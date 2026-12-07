import { describe, expect, it } from 'vitest'
import { APP_ASK } from '@/data/appTips'
import { ROLES } from '@/data/roles'
import { ROLE_APPS } from '@/data/workstation'
import { appTips } from './appTips'

describe('astuces des fenêtres du poste', () => {
  it('chaque outil de chaque rôle a un usage et des étapes', () => {
    for (const r of ROLES)
      for (const app of ROLE_APPS[r.id]) {
        const t = appTips({ role: r.id, app, todo: [] })
        expect(t.usage, `${r.id}/${app}`).not.toBe('')
        expect(t.etapes.length, `${r.id}/${app}`).toBeGreaterThan(0)
        expect(t.maintenant).toBeNull()
      }
  })

  it('on ne se conseille jamais de se demander à soi-même', () => {
    for (const r of ROLES) for (const app of ROLE_APPS[r.id]) for (const a of appTips({ role: r.id, app, todo: [] }).demander) expect(a.avec).not.toBe(r.id)
  })

  it('chaque conseil vise un rôle qui a l’outil', () => {
    for (const [app, list] of Object.entries(APP_ASK))
      for (const a of list) for (const r of a.pour ?? []) expect(ROLE_APPS[r], `${app} → ${r}`).toContain(app)
  })

  it('les outils de travail ont au moins une personne à qui demander', () => {
    const WORK: readonly string[] = ['work', 'jira', 'confluence', 'code', 'sql', 'tests', 'pipelines', 'glpi', 'ad', 'siem']
    for (const r of ROLES)
      for (const app of ROLE_APPS[r.id].filter((a) => WORK.includes(a)))
        expect(appTips({ role: r.id, app, todo: [] }).demander.length, `${r.id}/${app}`).toBeGreaterThan(0)
  })

  it('dit ce qui attend ici, ou dans quel outil aller', () => {
    const todo = [{ text: 'Coder totalAvecCode() — TS-44', app: 'code' as const, appName: 'VS Code' }]
    expect(appTips({ role: 'dev', app: 'code', todo }).maintenant).toMatchObject({ ici: true, text: todo[0]!.text })
    const ailleurs = appTips({ role: 'dev', app: 'jira', todo }).maintenant
    expect(ailleurs?.ici).toBe(false)
    expect(ailleurs?.text).toContain('VS Code')
  })
})
