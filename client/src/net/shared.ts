// Ce qui est partagé entre le serveur et les clients d'une partie en ligne (V4).
// - `keys`     : état tenu par le serveur, envoyé aux clients (lecture seule côté client) ;
// - `drafts`   : brouillons d'équipe (dictionnaires par lot) que les clients écrivent entrée par entrée ;
// - `actions`  : actions exécutées SUR LE SERVEUR (le client envoie l'appel, le serveur répond) ;
// - `entries`  : dictionnaires dont chaque entrée n'est envoyée qu'aux joueurs concernés.
// Le reste des stores (poste, inventaire, énergie, GLPI, réseau…) reste propre à chaque joueur.

import type { RoleId } from '@/data/roles'
import { isTeamRole, type TeamId } from '@/data/teams'
import { useAttackStore } from '@/stores/attack'
import { useCalendarStore } from '@/stores/calendar'
import { useClockStore } from '@/stores/clock'
import { useCodeStore } from '@/stores/code'
import { useDailyRoomStore } from '@/stores/dailyRoom'
import { useDocsStore } from '@/stores/docs'
import { useIncidentStore } from '@/stores/incident'
import { useJiraStore } from '@/stores/jira'
import { useMailStore } from '@/stores/mail'
import { usePipelinesStore } from '@/stores/pipelines'
import { useProjectStore } from '@/stores/project'

export interface Seat {
  role: RoleId
  team: TeamId
}

export interface SharedSpec {
  id: string
  use: () => unknown
  keys: readonly string[]
  drafts?: readonly string[]
  actions?: readonly string[]
  /** Clé de dictionnaire → visible par ce joueur ? (toutes visibles par défaut) */
  entries?: Record<string, (entry: string, seat: Seat) => boolean>
}

/** Rôle qui écrit chaque brouillon d'équipe (le serveur refuse les autres). */
export const DRAFT_ROLE: Record<string, RoleId> = { specDrafts: 'ba', storyDrafts: 'po', suites: 'qa', sqlDrafts: 'dba' }

const mailBoxOf = (s: Seat) => (isTeamRole(s.role) ? `${s.role}:${s.team}` : s.role)

/** L'ordre compte : les stores sont créés dans cet ordre (dépendances d'abord). */
export const SHARED: readonly SharedSpec[] = [
  { id: 'calendar', use: useCalendarStore, keys: ['events'], actions: ['add', 'update', 'remove'] },
  { id: 'clock', use: useClockStore, keys: ['startedAt', 'offset'] },
  { id: 'code', use: useCodeStore, keys: ['committed', 'log'], actions: ['commitFiles'] },
  { id: 'docs', use: useDocsStore, keys: ['pages'], actions: ['save', 'create', 'upsert'] },
  { id: 'jira', use: useJiraStore, keys: ['issues'], actions: ['setStatus', 'update', 'move', 'create', 'add'] },
  {
    id: 'mail', use: useMailStore, keys: ['boxes'], actions: ['markRead', 'toggleFlag', 'moveTo', 'send', 'deliver'],
    entries: { boxes: (box, seat) => box === mailBoxOf(seat) },
  },
  {
    id: 'project', use: useProjectStore,
    keys: ['stages', 'specs', 'stories', 'published', 'qaRuns', 'qaBusy', 'validations', 'bugs', 'everDelivered', 'teamScore', 'teamRevenue', 'contribByKey', 'allFeed', 'sqlPublished', 'lastIncident', 'baselines', 'incidentSource', 'presence', 'waiting'],
    drafts: ['specDrafts', 'storyDrafts', 'suites', 'sqlDrafts'],
    actions: ['publishSpec', 'publishStory', 'runQa', 'publishTests', 'validate', 'reportBug', 'publishSql'],
  },
  {
    id: 'incident', use: useIncidentStore, keys: ['sw', 'current', 'history', 'auto', 'autoFired'],
    actions: ['cli', 'patch', 'takeOver', 'close', 'tested', 'escalate'],
  },
  { id: 'attack', use: useAttackStore, keys: ['current', 'history', 'auto', 'autoFired'], actions: ['respond'] },
  { id: 'dailyRoom', use: useDailyRoomStore, keys: ['rooms'], actions: ['write', 'giveFloor'] },
  { id: 'pipelines', use: usePipelinesStore, keys: ['pipelineList', 'deployments'], actions: ['run', 'retry', 'deployProd', 'rollback'] },
]

export const sharedSpec = (id: string) => SHARED.find((s) => s.id === id)

/** Store vu comme un dictionnaire (accès générique aux refs et actions d'un store Pinia). */
export type AnyStore = Record<string, unknown>

/** Crée les stores partagés (dans la pinia active) et les renvoie par identifiant. */
export function sharedStores(): Record<string, AnyStore> {
  return Object.fromEntries(SHARED.map((s) => [s.id, s.use() as AnyStore]))
}

/** Valeur sérialisée (comparaison et envoi). */
export const snap = (v: unknown) => JSON.stringify(v ?? null)

const isDict = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** Une clé dont on envoie les entrées une à une (brouillons, boîtes mail). */
export const byEntry = (spec: SharedSpec, key: string) => !!spec.drafts?.includes(key) || !!spec.entries?.[key]

/** Valeur de la clé visible par un joueur (entrées filtrées). */
export function visibleValue(spec: SharedSpec, key: string, value: unknown, seat: Seat | null): unknown {
  const filter = spec.entries?.[key]
  if (!filter || !isDict(value)) return value
  return Object.fromEntries(Object.entries(value).filter(([k]) => seat && filter(k, seat)))
}

export { isDict }
