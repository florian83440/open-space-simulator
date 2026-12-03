import type { IconName } from './icons'
import type { RoleId } from './roles'

export type PcAppId = 'work' | 'outlook' | 'jira' | 'confluence' | 'code' | 'tests' | 'pipelines' | 'glpi' | 'supervision' | 'siem'

export interface PcApp {
  id: PcAppId
  nom: string
  icon: IconName
  /** Couleur de la vignette sur le bureau. */
  tint: string
}

export const PC_APPS: readonly PcApp[] = [
  { id: 'work', nom: 'Mon poste', icon: 'tasks', tint: '#12b5a6' },
  { id: 'outlook', nom: 'Outlook', icon: 'mail', tint: '#0f6cbd' },
  { id: 'jira', nom: 'Jira', icon: 'board', tint: '#0c66e4' },
  { id: 'confluence', nom: 'Confluence', icon: 'book', tint: '#1868db' },
  { id: 'code', nom: 'VS Code', icon: 'code', tint: '#1f6feb' },
  { id: 'tests', nom: 'Tests', icon: 'flask', tint: '#7048e8' },
  { id: 'pipelines', nom: 'Pipelines', icon: 'git', tint: '#e8590c' },
  { id: 'glpi', nom: 'GLPI', icon: 'ticket', tint: '#2f4a8a' },
  { id: 'supervision', nom: 'Supervision', icon: 'pulse', tint: '#2b8a3e' },
  { id: 'siem', nom: 'SIEM', icon: 'shield', tint: '#c92a2a' },
]

/** Outils accessibles par rôle : chacun n'a que ceux de son métier (un PO n'a pas le code). */
export const ROLE_APPS: Record<RoleId, readonly PcAppId[]> = {
  ba: ['work', 'outlook', 'confluence', 'jira'],
  po: ['work', 'outlook', 'jira', 'confluence'],
  sm: ['work', 'outlook', 'jira', 'confluence'],
  dev: ['work', 'outlook', 'code', 'pipelines', 'jira', 'confluence'],
  qa: ['work', 'outlook', 'tests', 'jira', 'confluence'],
  devops: ['work', 'outlook', 'pipelines', 'code', 'supervision', 'jira', 'confluence'],
  admin: ['work', 'outlook', 'glpi', 'supervision', 'confluence'],
  cyber: ['work', 'outlook', 'siem', 'glpi', 'supervision'],
}

export function appsForRole(role: RoleId): PcApp[] {
  const allowed = ROLE_APPS[role]
  return PC_APPS.filter((a) => allowed.includes(a.id))
}

export function canUseApp(role: RoleId, app: PcAppId): boolean {
  return ROLE_APPS[role].includes(app)
}

export function getPcApp(id: PcAppId | null): PcApp | undefined {
  return PC_APPS.find((a) => a.id === id)
}
