// Les deux équipes de TechCorp qui réalisent ensemble le projet TechShop, et le pôle transverse
// (DevOps, Admin, Support, Cyber) qui les sert toutes les deux. Noms tirés de l'œuvre de
// Saint-Exupéry, en clin d'œil au lycée.

import type { RoleId } from './roles'

export type TeamId = 'a' | 'b'
/** Zone de l'open space : l'espace d'une équipe ou le pôle transverse. */
export type ZoneId = TeamId | 'transverse'

export interface TeamInfo {
  id: ZoneId
  /** Nom complet (panneaux, HUD). */
  nom: string
  court: string
  /** Couleur d'identité (panneaux, écrans). */
  color: string
  /** Teinte des cloisons acoustiques de la zone. */
  felt: string
}

export const ZONES: Record<ZoneId, TeamInfo> = {
  a: { id: 'a', nom: 'Équipe Courrier Sud', court: 'Courrier Sud', color: '#4263eb', felt: '#a9bdf0' },
  b: { id: 'b', nom: 'Équipe Vol de Nuit', court: 'Vol de Nuit', color: '#e8590c', felt: '#f2c4a0' },
  transverse: { id: 'transverse', nom: 'Pôle Aéropostale', court: 'Aéropostale', color: '#0b7285', felt: '#9fd1cb' },
}

export const TEAM_IDS: readonly TeamId[] = ['a', 'b']

/** Rôles tenus dans chaque équipe ; les autres rôles forment le pôle transverse et servent les deux. */
export const TEAM_ROLES: readonly RoleId[] = ['ba', 'po', 'sm', 'dev', 'dba', 'qa']

export const isTeamRole = (role: RoleId) => TEAM_ROLES.includes(role)

/** Zone de travail d'un joueur : son équipe, ou le pôle transverse. */
export const zoneOf = (role: RoleId, team: TeamId): ZoneId => (isTeamRole(role) ? team : 'transverse')

/**
 * Le joueur (rôle, équipe) est-il concerné par ce qui touche l'équipe `team` ? Oui s'il en fait
 * partie ou s'il est au pôle transverse ; `team` absent = toute l'entreprise.
 */
export function concerns(role: RoleId, playerTeam: TeamId, team: TeamId | null | undefined): boolean {
  return !team || !isTeamRole(role) || team === playerTeam
}
