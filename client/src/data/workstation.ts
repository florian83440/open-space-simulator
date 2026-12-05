import type { IconName } from './icons'
import type { RoleId } from './roles'
import type { ZoneId } from './teams'

export type PcAppId = 'work' | 'outlook' | 'jira' | 'confluence' | 'code' | 'sql' | 'tests' | 'pipelines' | 'glpi' | 'ad' | 'supervision' | 'siem' | 'cmd' | 'guide'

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
  { id: 'sql', nom: 'Base de données', icon: 'database', tint: '#5f3dc4' },
  { id: 'tests', nom: 'Tests', icon: 'flask', tint: '#7048e8' },
  { id: 'pipelines', nom: 'Pipelines', icon: 'git', tint: '#e8590c' },
  { id: 'glpi', nom: 'GLPI', icon: 'ticket', tint: '#2f4a8a' },
  { id: 'ad', nom: 'Active Directory', icon: 'users', tint: '#1864ab' },
  { id: 'supervision', nom: 'Supervision', icon: 'pulse', tint: '#2b8a3e' },
  { id: 'siem', nom: 'SIEM', icon: 'shield', tint: '#c92a2a' },
  { id: 'cmd', nom: 'Invite de commandes', icon: 'terminal', tint: '#1e1e1e' },
  { id: 'guide', nom: 'Guide du métier', icon: 'info', tint: '#495057' },
]

/** Outils accessibles par rôle : chacun n'a que ceux de son métier (un PO n'a pas le code). */
export const ROLE_APPS: Record<RoleId, readonly PcAppId[]> = {
  ba: ['work', 'outlook', 'confluence', 'jira', 'cmd', 'guide'],
  po: ['work', 'outlook', 'jira', 'confluence', 'cmd', 'guide'],
  sm: ['work', 'outlook', 'jira', 'confluence', 'cmd', 'guide'],
  dev: ['work', 'outlook', 'code', 'sql', 'pipelines', 'jira', 'confluence', 'cmd', 'guide'],
  dba: ['work', 'outlook', 'sql', 'jira', 'confluence', 'cmd', 'guide'],
  qa: ['work', 'outlook', 'tests', 'jira', 'confluence', 'cmd', 'guide'],
  devops: ['work', 'outlook', 'pipelines', 'code', 'supervision', 'jira', 'confluence', 'cmd', 'guide'],
  admin: ['work', 'outlook', 'glpi', 'ad', 'supervision', 'confluence', 'cmd', 'guide'],
  support: ['work', 'outlook', 'glpi', 'ad', 'supervision', 'confluence', 'cmd', 'guide'],
  cyber: ['work', 'outlook', 'siem', 'glpi', 'supervision', 'cmd', 'guide'],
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

/** Système du poste : Windows pour les équipes projet, Linux pour l'exploitation et la sécurité. */
export type PcOs = 'windows' | 'linux'

/** Rôles de l'exploitation et de la sécurité, qui travaillent sur un poste Linux. */
export const LINUX_ROLES: readonly RoleId[] = ['admin', 'support', 'cyber']

/**
 * Système affiché : le portable et les postes du pôle sont ceux du joueur ; un poste d'îlot
 * d'équipe (`zone` 'a' ou 'b', où le support vient tester) reste celui de ses utilisateurs, sous Windows.
 */
export function osFor(role: RoleId, zone?: ZoneId): PcOs {
  if (!LINUX_ROLES.includes(role)) return 'windows'
  return zone === 'a' || zone === 'b' ? 'windows' : 'linux'
}

/** Nom affiché de l'appli selon le système (l'invite de commandes devient le Terminal sous Linux). */
export function appForOs(app: PcApp, os: PcOs): PcApp {
  return os === 'linux' && app.id === 'cmd' ? { ...app, nom: 'Terminal' } : app
}
