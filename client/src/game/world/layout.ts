// Plan de l'étage : une seule source pour la construction, les zones et l'apparition du joueur.
// Repère : x de -21 (ouest, baies vitrées) à 21 (est, entrée) ; z de -15 (sud, baies vitrées) à
// 15 (nord, salles de réunion).

export interface Rect {
  x0: number
  x1: number
  z0: number
  z1: number
}

export const inRect = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1

/** Îlots de 2 × 3 postes face à face (centre de l'îlot). */
export const ISLANDS = [
  { x: -14.5, z: -9.5 },
  { x: -7, z: -9.5 },
  { x: 0.5, z: -9.5 },
  { x: -14.5, z: -2.5 },
  { x: -7, z: -2.5 },
  { x: 0.5, z: -2.5 },
] as const

/** Salles de réunion vitrées le long du mur nord (porte côté open space, au sud). */
export const MEETING_ROOMS = [
  { name: 'Salle de réunion 1', label: 'Salle 1 · Ada', x: -17, z: 12, w: 8, d: 6 },
  { name: 'Salle de réunion 2', label: 'Salle 2 · Turing', x: -8.5, z: 12, w: 8, d: 6 },
] as const

/** Cabine téléphonique (bulle acoustique) près des salles. */
export const BOOTH = { x: -2.6, z: 13.6 } as const

/** Salle serveurs fermée, accès par badge (Admin, Cyber). */
export const SERVER_ROOM: Rect & { doorX: number } = { x0: 12, x1: 21, z0: 6, z1: 15, doorX: 14.6 }

/** Cafétéria le long du mur est. */
export const KITCHEN: Rect = { x0: 13, x1: 21, z0: -15, z1: -6.5 }

/** Espace détente (canapés) au nord, entre la cabine et la salle serveurs. */
export const LOUNGE: Rect = { x0: 1, x1: 11, z0: 8.5, z1: 15 }

/** Hall d'entrée (porte double dans le mur est). */
export const ENTRANCE = { z: 1.5, width: 2.2 } as const
export const HALL: Rect = { x0: 13, x1: 21, z0: -6.5, z1: 6 }

/** Poteaux porteurs (béton), placés dans les allées. */
export const COLUMNS = [
  [-10.75, -6], [-3.25, -6], [7, -6], [-10.75, 3.5], [-3.25, 3.5], [7, 3.5],
] as const

/** Zone de moquette de l'open space. */
export const OPEN_SPACE: Rect = { x0: -21, x1: 12, z0: -15, z1: 8.6 }

/** Apparition : dans le hall, face à l'open space. */
export const SPAWN = { x: 18.5, z: 1.5, yaw: -Math.PI / 2 } as const
