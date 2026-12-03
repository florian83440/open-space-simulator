import { describe, expect, it } from 'vitest'
import { ISSUE_SEED } from '@/data/apps/jira'
import { LOTS } from '@/data/project/lots'
import { kanbanColumns, wallScreen } from './wallboard'
import type { Stage } from './project'

describe('kanban physique', () => {
  it('recopie le sprint Jira colonne par colonne, sans le backlog', () => {
    const cols = kanbanColumns(ISSUE_SEED, 99)
    const sprint = ISSUE_SEED.filter((i) => i.sprint)
    expect(cols.flatMap((c) => c.notes.map((n) => n.key)).sort()).toEqual(sprint.map((i) => i.key).sort())
    for (const c of cols) for (const n of c.notes) expect(ISSUE_SEED.find((i) => i.key === n.key)!.status).toBe(c.status)
  })
  it('limite le nombre de post-it et compte le reste', () => {
    const cols = kanbanColumns(ISSUE_SEED, 1)
    for (const c of cols) expect(c.notes.length + c.more).toBe(ISSUE_SEED.filter((i) => i.sprint && i.status === c.status).length)
  })
})

describe('écran mural', () => {
  const stages = (s: Stage) => Object.fromEntries(LOTS.map((l, i) => [l.id, i < 2 ? s : 'attente'])) as Record<string, Stage>
  it('n’affiche que les lots commencés', () => {
    expect(wallScreen(LOTS, stages('pret'), null, null, 0, 0).lots).toHaveLength(2)
  })
  it('l’incident de production passe avant le pipeline rouge', () => {
    expect(wallScreen(LOTS, stages('incident'), { id: 1, status: 'echec', hash: 'x' }, null, 0, 0).alert).toBe('incident')
    expect(wallScreen(LOTS, stages('pret'), { id: 1, status: 'echec', hash: 'x' }, null, 0, 0).alert).toBe('pipeline')
    expect(wallScreen(LOTS, stages('livre'), { id: 1, status: 'succes', hash: 'x' }, null, 0, 0).alert).toBe('none')
  })
})
