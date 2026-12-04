// Effets « personnels » des actions partagées : points gagnés par le joueur, notifications.
// En solo ils s'appliquent tout de suite au joueur local. Sur le serveur, ils sont diffusés aux
// clients, qui les appliquent chacun selon leur rôle et leur équipe.

import type { IconName } from '@/data/icons'
import type { RoleId } from '@/data/roles'
import type { TeamId } from '@/data/teams'
import { useGameStore } from '@/stores/game'
import { useTasksStore } from '@/stores/tasks'

export interface Effects {
  /** Points gagnés (ou perdus) par l'équipe `team` : le joueur les voit s'il est concerné. */
  points(team: TeamId, pts: number): void
  /** Notification pour les rôles `roles` (tous si null) concernés par l'équipe `team` (toute l'entreprise si null). */
  notify(team: TeamId | null, roles: readonly RoleId[] | null, text: string, icon: IconName): void
  /** Points gagnés par un rôle (comptés dans sa progression : XP de la carte de rôle). */
  rolePoints(role: RoleId, pts: number, text: string): void
}

/** Application au joueur local (solo, ou client qui reçoit l'effet du serveur). */
export const localEffects: Effects = {
  points(team, pts) {
    const game = useGameStore()
    if (game.concernsMe(team)) game.addPoints(pts)
  },
  notify(team, roles, text, icon) {
    const game = useGameStore()
    if ((!roles || roles.includes(game.roleId)) && game.concernsMe(team)) game.toast(text, icon)
  },
  rolePoints(role, pts, text) {
    const game = useGameStore()
    if (game.roleId !== role) return
    const p = useTasksStore().progress[role]
    p.history.unshift({ id: `evt-${Date.now()}`, titre: text, tuto: false, detail: '', pts })
    p.points += pts
    game.addPoints(pts)
    game.toast(`${text} : +${pts} pts`, 'tasks')
  },
}

let impl: Effects = localEffects

export function setEffects(e: Effects) {
  impl = e
}

export const effects: Effects = {
  points: (team, pts) => impl.points(team, pts),
  notify: (team, roles, text, icon) => impl.notify(team, roles, text, icon),
  rolePoints: (role, pts, text) => impl.rolePoints(role, pts, text),
}
