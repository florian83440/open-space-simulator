// Relais des collègues : quand un lot attend trop longtemps le même rôle, le collègue PNJ de ce rôle fait
// l'étape à sa place (spec, story, code, requête, recette, mise en production). Personne ne reste bloqué
// parce qu'un autre rôle n'avance pas. Pur et déterministe (portable serveur).

import type { RoleId } from '@/data/roles'
import type { Stage } from './project'

export type RelayStep = 'spec' | 'story' | 'code' | 'sql' | 'recette' | 'prod'

export interface Blocker {
  role: RoleId
  step: RelayStep
}

/** Secondes réelles d'attente avant que le collègue PNJ prenne le relais. */
export const RELAY_DELAY = {
  /** Personne ne joue ce rôle dans l'équipe : le collègue enchaîne vite. */
  absent: 45,
  /** Un joueur tient le rôle : il a le temps de faire son travail (prévenu une minute avant). */
  present: 300,
} as const
/** Le joueur est prévenu tant de secondes avant le relais. */
export const RELAY_WARN = 60

/**
 * Départ scripté : des lots commencent déjà avancés (`startAt`) pour que chaque rôle ait du travail dès la
 * première minute. Les tests de chaîne complète le coupent pour dérouler un lot depuis la demande du client.
 */
export const SCRIPTED = { start: true }
export function setScriptedStart(on: boolean) {
  SCRIPTED.start = on
}

/** Ce que fait le collègue, pour les messages (« Hugo a … »). */
export const RELAY_TEXT: Record<RelayStep, string> = {
  spec: 'rédigé la spec',
  story: 'écrit la story et l’a envoyée dans le sprint',
  code: 'écrit le code',
  sql: 'publié la requête SQL',
  recette: 'fait la recette',
  prod: 'mis en production',
}

/** Ce qui reste à faire, pour l'avertissement (« … s'en chargera »). */
export const RELAY_TODO: Record<RelayStep, string> = {
  spec: 'la spec',
  story: 'la story',
  code: 'le code',
  sql: 'la requête SQL',
  recette: 'la recette',
  prod: 'la mise en production',
}

export interface LotState {
  stage: Stage
  /** Le code du lot est écrit (ou modifié, pour une évolution). */
  implemented: boolean
  /** Une anomalie (recette ou production) attend le Dev ou le DBA. */
  bugOpen: boolean
  /** Le lot a besoin d'une requête SQL du DBA. */
  needsSql: boolean
  /** La requête publiée est conforme sur toutes les données. */
  sqlOk: boolean
  /** Rôle qui doit corriger l'anomalie de production. */
  incidentRole?: RoleId
  /** Le code a changé depuis l'anomalie de production. */
  fixedSinceIncident: boolean
}

/** Qui fait attendre le lot en ce moment (null : rien à faire, ou lot pas encore demandé / livré). */
export function blockerOf(s: LotState): Blocker | null {
  switch (s.stage) {
    case 'besoin':
      return { role: 'ba', step: 'spec' }
    case 'spec':
      return { role: 'po', step: 'story' }
    case 'pret':
      return !s.implemented || s.bugOpen ? { role: 'dev', step: 'code' } : { role: 'qa', step: 'recette' }
    case 'valide':
      return s.needsSql && !s.sqlOk ? { role: 'dba', step: 'sql' } : { role: 'devops', step: 'prod' }
    case 'incident':
      if (s.incidentRole === 'dba') return s.sqlOk ? { role: 'qa', step: 'recette' } : { role: 'dba', step: 'sql' }
      return s.fixedSinceIncident ? { role: 'qa', step: 'recette' } : { role: 'dev', step: 'code' }
    default:
      return null
  }
}

export const blockerKey = (b: Blocker | null) => (b ? `${b.role}:${b.step}` : '')

/** Où en est l'attente : rien, avertir le joueur, ou le collègue agit. */
export function relayDue(waited: number, present: boolean): 'wait' | 'warn' | 'act' {
  const delay = present ? RELAY_DELAY.present : RELAY_DELAY.absent
  if (waited >= delay) return 'act'
  if (present && waited >= delay - RELAY_WARN) return 'warn'
  return 'wait'
}

/** Secondes restantes avant le relais. */
export const relayLeft = (waited: number, present: boolean) => Math.max(0, Math.ceil((present ? RELAY_DELAY.present : RELAY_DELAY.absent) - waited))
