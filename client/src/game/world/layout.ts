import type { P2, NavGraph } from '@/logic/nav'
import type { Spot } from '@/logic/npcs'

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

// ── Déplacements des PNJ ────────────────────────────────────────────────────────────────────
// Allées dégagées : sud le long des vitres (z = -13), entre les deux rangées d'îlots (z = -5),
// au nord des îlots (z = 1.5), et passages entre les îlots (x = -18.3, -9.95, -2.5, 4.5, 8.2),
// puis le hall et la cafétéria (x = 15).
const NAV_X = [-18.3, -9.95, -2.5, 4.5, 8.2] as const
const NAV_Z = [-13, -5, 1.5] as const

function buildNav(): NavGraph {
  const nodes: P2[] = []
  const edges: [number, number][] = []
  const id = (xi: number, zi: number) => zi * NAV_X.length + xi
  for (const z of NAV_Z) for (const x of NAV_X) nodes.push([x, z])
  for (let zi = 0; zi < NAV_Z.length; zi++)
    for (let xi = 0; xi < NAV_X.length; xi++) {
      if (xi + 1 < NAV_X.length) edges.push([id(xi, zi), id(xi + 1, zi)])
      if (zi + 1 < NAV_Z.length) edges.push([id(xi, zi), id(xi, zi + 1)])
    }
  // Hall et cafétéria, raccordés au bout de l'allée centrale et de l'allée nord
  const hallS = nodes.push([15, -5]) - 1
  const hallN = nodes.push([15, 1.5]) - 1
  const kitchen = nodes.push([15, -8.8]) - 1
  edges.push([id(4, 1), hallS], [id(4, 2), hallN], [hallS, hallN], [hallS, kitchen])
  return { nodes, edges }
}

export const NAV: NavGraph = buildNav()

/** Lieux où les PNJ vont de temps en temps (position debout, regard, durée sur place en s). */
export const NPC_SPOTS: readonly Spot[] = [
  { id: 'cafe', activity: 'cafe', pos: [19.7, -9.75], yaw: Math.PI / 2, dwell: [25, 45], weight: 3 },
  { id: 'cafe2', activity: 'cafe', pos: [19.7, -10.6], yaw: Math.PI / 2 + 0.3, dwell: [20, 40], weight: 1 },
  { id: 'eau', activity: 'eau', pos: [13.4, -8.25], yaw: 0, dwell: [10, 20], weight: 1.5 },
  { id: 'imprimante', activity: 'imprimante', pos: [9.05, 2.4], yaw: Math.PI / 2, dwell: [10, 18], weight: 1.5 },
  { id: 'kanban', activity: 'kanban', pos: [8.75, -2.5], yaw: Math.PI / 2, dwell: [20, 35], weight: 1 },
  { id: 'kanban2', activity: 'kanban', pos: [8.8, -1.6], yaw: Math.PI / 2 + 0.25, dwell: [20, 35], weight: 0.6 },
  { id: 'fenetre', activity: 'fenetre', pos: [-6, -14.1], yaw: Math.PI, dwell: [12, 25], weight: 0.6 },
  { id: 'fenetre2', activity: 'fenetre', pos: [-20.1, -7.5], yaw: -Math.PI / 2, dwell: [12, 25], weight: 0.4 },
]
