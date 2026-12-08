// Messages échangés entre le navigateur et le serveur de partie (WebSocket, JSON).

import type { IconName } from '@/data/icons'
import type { RoleId } from '@/data/roles'
import type { TeamId } from '@/data/teams'
import type { ChatLine, ChatScope } from '@/logic/chat'

export type GameStatus = 'attente' | 'en-cours'

/** Un étudiant tel que le voit l'enseignant. */
export interface PlayerView {
  id: string
  name: string
  team: TeamId | null
  role: RoleId | null
  connected: boolean
}

/** Suivi de la partie pour l'enseignant. */
export interface GameStats {
  teamScore: Record<TeamId, number>
  teamRevenue: Record<TeamId, number>
  /** Étape de chaque lot (id → étape). */
  stages: Record<string, string>
  clock: string
  feed: { at: string; text: string; pts: number; team: TeamId }[]
  /** Incident réseau en cours (vue enseignant : la cause est indiquée). */
  incident: { id: string; cause: string; cible: string; since: string; escalated: boolean; restored: boolean } | null
  autoIncidents: boolean
  incidents: { id: string; cause: string; cible: string; closedBy: string; detail: string }[]
  /** Cyberattaque en cours (vue enseignant : le scénario est indiqué). */
  attack: { id: string; cause: string; since: string; alerted: boolean } | null
  autoAttacks: boolean
  attacks: { id: string; cause: string; closedBy: string; detail: string }[]
}

export interface LobbyView {
  code: string
  status: GameStatus
  players: PlayerView[]
  stats: GameStats | null
}

/** Ce que voit un étudiant de la partie avant le lancement. */
export interface MyLobby {
  code: string
  status: GameStatus
  name: string
  team: TeamId | null
  role: RoleId | null
  count: number
}

/** Position d'un avatar dans l'open space (siège = index dans le registre des places, identique chez tous). */
export interface Pose {
  x: number
  z: number
  yaw: number
  seat: number | null
}

/** Un autre joueur tel qu'on le voit en 3D. */
export interface AvatarView extends Pose {
  id: string
  name: string
  role: RoleId
}

export type ClientMsg =
  | { t: 'prof:login'; password: string }
  | { t: 'prof:resume'; token: string }
  | { t: 'prof:create' }
  | { t: 'prof:assign'; playerId: string; team: TeamId | null; role: RoleId | null }
  | { t: 'prof:shuffle' }
  | { t: 'prof:start' }
  | { t: 'prof:kick'; playerId: string }
  | { t: 'prof:end' }
  | { t: 'prof:incident'; action: 'trigger' | 'resolve' | 'auto'; panne?: string | null; auto?: boolean }
  | { t: 'prof:attack'; action: 'trigger' | 'resolve' | 'auto'; attack?: string | null; auto?: boolean }
  | { t: 'join'; code: string; name: string }
  | { t: 'rejoin'; token: string }
  | { t: 'leave' }
  | { t: 'rpc'; id: number; store: string; action: string; args: unknown[] }
  | { t: 'draft'; store: string; key: string; entry: string; value: unknown }
  | { t: 'pose'; pose: Pose }
  | { t: 'chat'; scope: ChatScope; text: string }

export type ServerMsg =
  | { t: 'error'; message: string; fatal?: boolean }
  | { t: 'prof:ok'; token: string }
  | { t: 'lobby'; lobby: LobbyView }
  | { t: 'joined'; token: string; me: MyLobby }
  | { t: 'me'; me: MyLobby }
  | { t: 'start'; serverNow: number; snapshot: Record<string, Record<string, unknown>> }
  | { t: 'state'; store: string; key: string; value?: unknown; entries?: Record<string, unknown>; removed?: string[] }
  | { t: 'effect'; kind: 'points'; team: TeamId; pts: number }
  | { t: 'effect'; kind: 'rolePoints'; role: RoleId; pts: number; text: string }
  | { t: 'effect'; kind: 'notify'; team: TeamId | null; roles: RoleId[] | null; text: string; icon: IconName }
  | { t: 'rpc:res'; id: number; ok: boolean; result?: unknown; error?: string }
  | { t: 'avatars'; list: AvatarView[] }
  /** Joueurs de la partie (panneau équipe), renvoyé quand la liste ou les connexions changent. */
  | { t: 'roster'; list: PlayerView[] }
  /** Messages du chat visibles par ce joueur (historique au départ, puis un par un). */
  | { t: 'chat'; list: ChatLine[] }
  | { t: 'ended' }

/** Code de partie : 6 caractères sans ambiguïté (pas de O/0, I/1). */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const normalizeCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
