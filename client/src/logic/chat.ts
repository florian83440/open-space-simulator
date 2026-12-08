// Chat de la partie en ligne (pur, partagé client / serveur) : deux canaux.
// - « equipe »     : les joueurs du même espace (Courrier Sud, Vol de Nuit, ou le pôle Aéropostale) ;
// - « entreprise » : tous les joueurs de la partie.

import type { RoleId } from '@/data/roles'
import { zoneOf, type TeamId, type ZoneId } from '@/data/teams'

export type ChatScope = 'equipe' | 'entreprise'
export const CHAT_SCOPES: readonly ChatScope[] = ['equipe', 'entreprise']

export interface ChatLine {
  id: number
  from: string
  role: RoleId
  /** Espace de l'auteur (canal « equipe »). */
  zone: ZoneId
  scope: ChatScope
  text: string
  at: number
}

export const CHAT_MAX_LEN = 280
/** Messages gardés par le serveur (rejoués à un joueur qui se reconnecte). */
export const CHAT_HISTORY = 200
/** Délai minimum entre deux messages d'un même joueur (ms). */
export const CHAT_MIN_GAP = 400

/** Texte envoyable : sans caractères de contrôle, espaces resserrés, longueur bornée ('' = refusé). */
export function cleanChat(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CHAT_MAX_LEN)
}

/** Ce joueur (rôle, équipe) voit-il ce message ? */
export function canSeeChat(line: Pick<ChatLine, 'scope' | 'zone'>, seat: { role: RoleId; team: TeamId }): boolean {
  return line.scope === 'entreprise' || line.zone === zoneOf(seat.role, seat.team)
}
