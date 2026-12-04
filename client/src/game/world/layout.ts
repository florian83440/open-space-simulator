import type { TeamId, ZoneId } from '@/data/teams'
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

/**
 * Îlots de 2 × 3 postes face à face (centre de l'îlot) et zone de chacun : l'open space est découpé
 * en trois bandes nord-sud (équipe A à l'ouest, équipe B au centre, pôle transverse à l'est, près
 * de la salle serveurs), 12 postes chacune.
 */
export const ISLANDS: readonly { x: number; z: number; zone: ZoneId }[] = [
  { x: -14.5, z: -9.5, zone: 'a' },
  { x: -7, z: -9.5, zone: 'b' },
  { x: 0.5, z: -9.5, zone: 'transverse' },
  { x: -14.5, z: -2.5, zone: 'a' },
  { x: -7, z: -2.5, zone: 'b' },
  { x: 0.5, z: -2.5, zone: 'transverse' },
]

/** Bandes de l'open space (zone affichée dans le HUD). */
export const ZONE_RECTS: readonly { zone: ZoneId; rect: Rect }[] = [
  { zone: 'a', rect: { x0: -21, x1: -10.75, z0: -15, z1: 8.6 } },
  { zone: 'b', rect: { x0: -10.75, x1: -3.25, z0: -15, z1: 8.6 } },
  { zone: 'transverse', rect: { x0: -3.25, x1: 12, z0: -15, z1: 8.6 } },
]

/**
 * Cloisons acoustiques entre les bandes, sur la ligne des poteaux, ouvertes au droit des allées
 * (z = -13, -5 et 1,5) pour circuler d'un espace à l'autre.
 */
export const PARTITIONS: readonly { x: number; z0: number; z1: number }[] = [-10.75, -3.25].flatMap((x) => [
  { x, z0: -12.2, z1: -6.35 },
  { x, z0: -4, z1: 0.2 },
])

/** Bureau vitré de la direction des projets (managers PNJ), au sud-est ; porte au nord. */
export const MANAGER_OFFICE: Rect & { doorX: number; doorW: number } = { x0: 5, x1: 12, z0: -15, z1: -8.6, doorX: 8.2, doorW: 1.1 }
/** Postes de la direction (centre du bureau, écran vers la façade sud). */
export const MANAGER_DESKS: readonly P2[] = [[6.4, -12.6], [8.2, -12.6], [10, -12.6]]

/**
 * Local stock informatique (Support, Admin) : à côté de la salle serveurs, dans l'angle nord-est du
 * hall (adossé au mur de la salle serveurs et au mur est), porte à l'ouest (doorZ), à 3 m de la
 * porte à badge des serveurs. Construit par game/world/stockRoom.ts.
 */
export const STOCK_ROOM: Rect & { doorZ: number; doorW: number } = { x0: 17.6, x1: 20.85, z0: 3.3, z1: 5.9, doorZ: 4.6, doorW: 1 }

/** Kanban et écran mural de chaque équipe, au nord de sa bande, tournés vers le sud. */
export const TEAM_BOARDS: Record<TeamId, { kanban: { x: number; z: number }; screen: { x: number; z: number } }> = {
  a: { kanban: { x: -17, z: 5.6 }, screen: { x: -12.6, z: 5.6 } },
  b: { kanban: { x: -8.8, z: 5.6 }, screen: { x: -5.6, z: 5.6 } },
}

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

/** Dans le hall, face à l'open space (si l'on ne trouve pas de place libre en sortant de l'intégration). */
export const SPAWN = { x: 18.5, z: 1.5, yaw: -Math.PI / 2 } as const

/**
 * Salle d'intégration du premier jour, hors de l'étage (loin au nord, sans fenêtre) : chaque joueur
 * y est seul avec Claire et un poste, puis il rejoint l'open space. Les autres joueurs qui s'y
 * trouvent ne sont pas affichés (chacun a « sa » salle). Construite par game/world/onboarding.ts.
 */
export const ONBOARDING: Rect = { x0: -4, x1: 4, z0: 296, z1: 302 }
export const ONBOARDING_PLACE = 'Salle d’intégration'
/** Apparition du joueur dans la salle, face au tableau et à Claire. */
export const ONBOARDING_SPAWN = { x: -0.6, z: 297.4, yaw: 0 } as const
/** Où se tient Claire dans la salle : à gauche du tableau, tournée vers la salle. */
export const ONBOARDING_MANAGER = { x: -2.5, z: 300.6, yaw: Math.PI } as const

// ── Déplacements des PNJ ────────────────────────────────────────────────────────────────────
// Allées dégagées : sud le long des vitres (z = -13), entre les deux rangées d'îlots (z = -5),
// au nord des îlots (z = 1,5), devant les tableaux des équipes (z = 4,4), et passages entre les
// îlots (x = -18,3, -9,95, -2,5, 4,5, 8,2), puis le hall, la cafétéria et le bureau de la direction.
const NAV_X = [-18.3, -9.95, -2.5, 4.5, 8.2] as const
const NAV_Z = [-13, -5, 1.5] as const
/** Allée des tableaux d'équipe. */
const BOARD_Z = 4.4

function buildNav(): NavGraph {
  const nodes: P2[] = []
  const edges: [number, number][] = []
  const at = new Map<string, number>()
  const node = (p: P2) => {
    const k = `${p[0]},${p[1]}`
    if (!at.has(k)) at.set(k, nodes.push(p) - 1)
    return at.get(k)!
  }
  const link = (a: P2, b: P2) => edges.push([node(a), node(b)])
  // Grille des allées, sauf le coin sud-est occupé par le bureau de la direction.
  const inOffice = (x: number, z: number) => x > MANAGER_OFFICE.x0 && z < MANAGER_OFFICE.z1
  NAV_Z.forEach((z, zi) =>
    NAV_X.forEach((x, xi) => {
      if (inOffice(x, z)) return
      const xr = NAV_X[xi + 1]
      if (xr !== undefined && !inOffice(xr, z)) link([x, z], [xr, z])
      const zn = NAV_Z[zi + 1]
      if (zn !== undefined) link([x, z], [x, zn])
    }),
  )
  // Allée des tableaux d'équipe
  const north = [-18.3, -9.95, -2.5] as const
  north.forEach((x, i) => {
    link([x, 1.5], [x, BOARD_Z])
    const next = north[i + 1]
    if (next !== undefined) link([x, BOARD_Z], [next, BOARD_Z])
  })
  // Bureau de la direction : on entre par la porte nord, allée devant les postes.
  const ox = MANAGER_OFFICE.doorX
  link([ox, -5], [ox, -10.2])
  link([MANAGER_DESKS[0]![0], -10.2], [ox, -10.2])
  link([ox, -10.2], [MANAGER_DESKS[2]![0], -10.2])
  // Hall et cafétéria, raccordés au bout de l'allée centrale et de l'allée nord
  link([8.2, -5], [15, -5])
  link([8.2, 1.5], [15, 1.5])
  link([15, -5], [15, 1.5])
  link([15, -5], [15, -8.8])
  return { nodes, edges }
}

export const NAV: NavGraph = buildNav()

const kb = TEAM_BOARDS
/** Lieux où les PNJ vont de temps en temps (position debout, regard, durée sur place en s). */
export const NPC_SPOTS: readonly Spot[] = [
  { id: 'cafe', activity: 'cafe', pos: [19.7, -9.75], yaw: Math.PI / 2, dwell: [25, 45], weight: 3 },
  { id: 'cafe2', activity: 'cafe', pos: [19.7, -10.6], yaw: Math.PI / 2 + 0.3, dwell: [20, 40], weight: 1 },
  { id: 'eau', activity: 'eau', pos: [13.4, -8.25], yaw: 0, dwell: [10, 20], weight: 1.5 },
  { id: 'imprimante', activity: 'imprimante', pos: [9.05, 2.4], yaw: Math.PI / 2, dwell: [10, 18], weight: 1.5 },
  { id: 'kanban-a', activity: 'kanban', pos: [kb.a.kanban.x - 0.3, 4.75], yaw: 0, dwell: [20, 35], weight: 0.8 },
  { id: 'ecran-a', activity: 'kanban', pos: [kb.a.screen.x + 0.2, 4.7], yaw: -0.15, dwell: [15, 30], weight: 0.5 },
  { id: 'kanban-b', activity: 'kanban', pos: [kb.b.kanban.x + 0.3, 4.75], yaw: 0, dwell: [20, 35], weight: 0.8 },
  { id: 'ecran-b', activity: 'kanban', pos: [kb.b.screen.x - 0.2, 4.7], yaw: 0.15, dwell: [15, 30], weight: 0.5 },
  { id: 'fenetre', activity: 'fenetre', pos: [-6, -14.1], yaw: Math.PI, dwell: [12, 25], weight: 0.6 },
  { id: 'fenetre2', activity: 'fenetre', pos: [-20.1, -7.5], yaw: -Math.PI / 2, dwell: [12, 25], weight: 0.4 },
]

/** Incident en production : des collègues viennent voir l'écran mural de l'équipe. */
export function screenGather(team: TeamId): Spot[] {
  const { x, z } = TEAM_BOARDS[team].screen
  return [
    { id: `ecran-${team}1`, activity: 'kanban', pos: [x - 0.5, z - 0.95], yaw: 0.15, dwell: [30, 45], weight: 0 },
    { id: `ecran-${team}2`, activity: 'kanban', pos: [x + 0.5, z - 0.95], yaw: -0.15, dwell: [30, 45], weight: 0 },
    { id: `ecran-${team}3`, activity: 'kanban', pos: [x, z - 1.5], yaw: 0, dwell: [25, 40], weight: 0 },
  ]
}
