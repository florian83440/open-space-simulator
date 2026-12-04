// Répartition des étudiants dans l'entreprise (logique pure, portable serveur). Les places sont
// remplies par priorité : d'abord une chaîne jouable par équipe (BA, PO, Dev, QA), puis le DevOps
// qui met en production, puis les rôles qui complètent la chaîne, enfin les doublons utiles.
// L'enseignant ajuste ensuite à la main.

import type { RoleId } from '@/data/roles'
import { isTeamRole, type TeamId } from '@/data/teams'
import { seededRng, shuffle } from './random'

export interface Slot {
  team: TeamId
  role: RoleId
}

const s = (role: RoleId, team: TeamId = 'a'): Slot => ({ role, team })

/** Places dans l'ordre où on les remplit. */
export const SLOT_PRIORITY: readonly Slot[] = [
  s('ba', 'a'), s('po', 'a'), s('dev', 'a'), s('qa', 'a'),
  s('ba', 'b'), s('po', 'b'), s('dev', 'b'), s('qa', 'b'),
  s('devops'),
  s('dba', 'a'), s('dba', 'b'),
  s('sm', 'a'), s('sm', 'b'),
  s('support'), s('admin'), s('cyber'),
]

/** Doublons, dans l'ordre, une fois toutes les places tenues (puis on recommence). */
export const DOUBLES: readonly Slot[] = [
  s('dev', 'a'), s('dev', 'b'), s('support'), s('qa', 'a'), s('qa', 'b'), s('devops'), s('ba', 'a'), s('ba', 'b'),
]

/** Les `n` premières places. */
export function slotsFor(n: number): Slot[] {
  const out = SLOT_PRIORITY.slice(0, n)
  for (let i = 0; out.length < n; i++) out.push(DOUBLES[i % DOUBLES.length]!)
  return out
}

/** Tirage : chaque joueur reçoit une place au hasard parmi les `n` premières. */
export function shuffleSlots(playerIds: readonly string[], seed: number): Record<string, Slot> {
  const slots = shuffle(slotsFor(playerIds.length), seededRng(seed))
  return Object.fromEntries(playerIds.map((id, i) => [id, slots[i]!]))
}

/** Place cohérente : les rôles du pôle transverse n'ont pas d'équipe (on les range en `a`). */
export function normalizeSlot(role: RoleId, team: TeamId | null): Slot {
  return { role, team: isTeamRole(role) ? (team ?? 'a') : 'a' }
}
