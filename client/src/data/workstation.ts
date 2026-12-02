import type { IconName } from './icons'

export type PcAppId = 'work' | 'jira' | 'glpi' | 'code' | 'cal' | 'specs'

export interface PcApp {
  id: PcAppId
  nom: string
  icon: IconName
}

export const PC_APPS: readonly PcApp[] = [
  { id: 'work', nom: 'Mon poste', icon: 'tasks' },
  { id: 'jira', nom: 'Jira', icon: 'board' },
  { id: 'glpi', nom: 'GLPI', icon: 'ticket' },
  { id: 'code', nom: 'VS Code', icon: 'code' },
  { id: 'cal', nom: 'Calendrier', icon: 'cal' },
  { id: 'specs', nom: 'Specs', icon: 'doc' },
]

export function getPcApp(id: PcAppId | null): PcApp | undefined {
  return PC_APPS.find((a) => a.id === id)
}

// --- Contenus de démonstration (statiques en attendant la V5 : tickets qui circulent) ---

export interface JiraCard {
  k: string
  t: string
  p: string
}

export const JIRA_BOARD: { todo: JiraCard[]; doing: JiraCard[]; done: JiraCard[] } = {
  todo: [
    { k: 'US-42', t: 'Paiement différé', p: 'Haute' },
    { k: 'US-70', t: 'Multi-langue', p: 'Moyenne' },
  ],
  doing: [
    { k: 'US-33', t: 'Recherche produits', p: 'Haute' },
    { k: 'US-30', t: 'Page profil', p: 'Basse' },
  ],
  done: [
    { k: 'US-21', t: 'Connexion', p: '' },
    { k: 'US-24', t: 'Catalogue', p: '' },
  ],
}

export type GlpiStatus = 'Nouveau' | 'En cours' | 'Résolu'

export interface GlpiTicket {
  id: string
  t: string
  s: GlpiStatus
  p: string
}

export const GLPI_TICKETS: readonly GlpiTicket[] = [
  { id: '#1042', t: 'Serveur SRV-DB-01 injoignable', s: 'En cours', p: 'Majeure' },
  { id: '#1039', t: 'Demande : accès VPN', s: 'Nouveau', p: 'Mineure' },
  { id: '#1036', t: 'Imprimante 2e étage HS', s: 'Résolu', p: 'Mineure' },
  { id: '#1030', t: 'Évolution : export PDF', s: 'Nouveau', p: 'Moyenne' },
]

export const MEETING_TYPES = [
  'Daily stand-up',
  'Atelier de cadrage',
  'Sprint planning',
  'Revue / démo',
  'Rétrospective',
  'Comité sécurité',
] as const

export const DAY_HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17] as const

export const DEFAULT_CODE = '// Ton code ici\nfunction main() {\n  \n}\n'
