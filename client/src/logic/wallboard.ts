import type { Issue, IssueStatus } from '@/data/apps/jira'
import type { RoleId } from '@/data/roles'
import type { TeamId } from '@/data/teams'
import type { LotDef, Stage } from './project'
import type { PipelineStatus } from './pipelines'

// Management visuel : ce qu'affichent le kanban physique et l'écran mural de l'open space.
// Pur (aucune dépendance au rendu) : le même état servira à tous les joueurs en V4.

export interface KanbanNote {
  key: string
  type: Issue['type']
  assignee: RoleId | null
  /** Anomalie de production ou bloquante : post-it rouge. */
  urgent: boolean
}

export interface KanbanColumn {
  status: IssueStatus
  label: string
  notes: KanbanNote[]
  /** Post-it qui ne tiennent pas sur le tableau. */
  more: number
}

const COLUMNS: { status: IssueStatus; label: string }[] = [
  { status: 'todo', label: 'À faire' },
  { status: 'progress', label: 'En cours' },
  { status: 'review', label: 'En revue' },
  { status: 'done', label: 'Fait' },
]

/**
 * Le kanban d'une équipe recopie son sprint Jira (ses tickets et ceux du pôle transverse), colonne
 * par colonne (au plus `max` post-it par colonne). Sans `team`, tout le sprint.
 */
export function kanbanColumns(issues: readonly Issue[], max = 8, team?: TeamId): KanbanColumn[] {
  const sprint = issues.filter((i) => i.sprint && (!team || !i.team || i.team === team)).sort((a, b) => a.rank - b.rank)
  return COLUMNS.map((c) => {
    const all = sprint.filter((i) => i.status === c.status)
    // Les tickets terminés les plus récents d'abord : ce sont eux qu'on vient d'accrocher.
    const ordered = c.status === 'done' ? [...all].reverse() : all
    return {
      ...c,
      notes: ordered.slice(0, max).map((i) => ({
        key: i.key, type: i.type, assignee: i.assignee, urgent: i.type === 'bug' && (i.priority === 'highest' || i.labels.includes('production')),
      })),
      more: Math.max(0, all.length - max),
    }
  })
}

export type Alert = 'none' | 'pipeline' | 'incident'

export interface WallLot {
  key: string
  titre: string
  stage: Stage
}

export interface WallScreen {
  lots: WallLot[]
  delivered: number
  total: number
  income: number
  revenue: number
  pipeline: { id: number; status: PipelineStatus; hash: string } | null
  prodHash: string | null
  alert: Alert
}

/** Ce que montre l'écran mural : avancement des lots, dernier pipeline, production, alerte. */
export function wallScreen(
  lots: readonly LotDef[],
  stages: Readonly<Record<string, Stage>>,
  pipeline: WallScreen['pipeline'],
  prodHash: string | null,
  revenue: number,
  income: number,
): WallScreen {
  const visible = lots.filter((l) => stages[l.id] !== 'attente')
  const alert: Alert = visible.some((l) => stages[l.id] === 'incident')
    ? 'incident'
    : pipeline?.status === 'echec'
      ? 'pipeline'
      : 'none'
  return {
    lots: visible.map((l) => ({ key: l.key, titre: l.titre, stage: stages[l.id]! })),
    delivered: visible.filter((l) => stages[l.id] === 'livre').length,
    total: lots.length,
    income,
    revenue,
    pipeline,
    prodHash,
    alert,
  }
}
