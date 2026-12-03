import { describe, expect, it } from 'vitest'
import {
  COLUMNS, ISLANDS, MANAGER_DESKS, MANAGER_OFFICE, NAV, NPC_SPOTS, PARTITIONS, SERVER_ROOM, STOCK_ROOM, TEAM_BOARDS, screenGather,
} from '@/game/world/layout'
import { findPath, type P2 } from './nav'

// Obstacles du plan réel (rectangles x0, x1, z0, z1) : plateaux des îlots, poteaux, cloisons entre
// les équipes, kanbans et écrans muraux, bureau vitré de la direction (porte au nord), mange-debout,
// imprimante, salle serveurs. Un PNJ (≈ 25 cm de rayon) ne doit jamais les traverser.
const R = 0.22
const O = MANAGER_OFFICE
const OBSTACLES: [number, number, number, number][] = [
  ...ISLANDS.map((i) => [i.x - 2.4, i.x + 2.4, i.z - 0.8, i.z + 0.8] as [number, number, number, number]),
  ...COLUMNS.map(([x, z]) => [x - 0.28, x + 0.28, z - 0.28, z + 0.28] as [number, number, number, number]),
  ...PARTITIONS.map((p) => [p.x - 0.23, p.x + 0.23, p.z0, p.z1] as [number, number, number, number]),
  ...Object.values(TEAM_BOARDS).flatMap((t) => [
    [t.kanban.x - 1.1, t.kanban.x + 1.1, t.kanban.z - 0.3, t.kanban.z + 0.3],
    [t.screen.x - 0.86, t.screen.x + 0.86, t.screen.z - 0.2, t.screen.z + 0.3],
  ] as [number, number, number, number][]),
  // Bureau de la direction : parois ouest, est et nord (de part et d'autre de la porte), postes, bibliothèque
  [O.x0 - 0.05, O.x0 + 0.05, O.z0, O.z1],
  [O.x1 - 0.05, O.x1 + 0.05, O.z0, O.z1],
  [O.x0, O.doorX - O.doorW / 2, O.z1 - 0.05, O.z1 + 0.05],
  [O.doorX + O.doorW / 2, O.x1, O.z1 - 0.05, O.z1 + 0.05],
  ...MANAGER_DESKS.map(([x, z]) => [x - 0.8, x + 0.8, z - 0.4, z + 0.4] as [number, number, number, number]),
  [O.x1 - 0.6, O.x1, -13.4, -10.8],
  [15.9, 16.7, -12.2, -9.8],
  [9.47, 10.13, 2.07, 2.73],
  [SERVER_ROOM.x0, SERVER_ROOM.x1, SERVER_ROOM.z0, SERVER_ROOM.z1],
  [STOCK_ROOM.x0, STOCK_ROOM.x1, STOCK_ROOM.z0, STOCK_ROOM.z1],
]

function hits([x, z]: P2) {
  return OBSTACLES.some(([x0, x1, z0, z1]) => x > x0 - R && x < x1 + R && z > z0 - R && z < z1 + R)
}

function crosses(from: P2, path: P2[]) {
  let a = from
  for (const b of path) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)
    for (let k = 1; k < n; k++) {
      const p: P2 = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]
      if (hits(p)) return p
    }
    a = b
  }
  return null
}

// Points debout derrière chaque fauteuil (comme dans desks.ts : fauteuil à 0,9 m du bureau,
// debout 0,75 m plus loin), y compris les postes de la direction (fauteuil côté porte).
const STANDS: P2[] = [
  ...ISLANDS.flatMap((i) => [-1, 1].flatMap((side) => [-1, 0, 1].map((c) => [i.x + c * 1.6, i.z + side * (0.4 + 0.9 + 0.75)] as P2))),
  ...MANAGER_DESKS.map(([x, z]) => [x, z + 0.9 + 0.75] as P2),
]

describe('trajets des PNJ sur le plan réel', () => {
  it('le graphe d’allées ne traverse aucun obstacle', () => {
    for (const [i, j] of NAV.edges) expect(crosses(NAV.nodes[i]!, [NAV.nodes[j]!]), `${NAV.nodes[i]} → ${NAV.nodes[j]}`).toBeNull()
  })
  it('les lieux de visite et les points devant les écrans sont dégagés', () => {
    for (const s of [...NPC_SPOTS, ...screenGather('a'), ...screenGather('b')]) expect(hits(s.pos), s.id).toBe(false)
  })
  it('de chaque poste à chaque lieu (et retour) sans traverser de mobilier', () => {
    const targets = [...NPC_SPOTS.map((s) => s.pos), ...screenGather('a').map((s) => s.pos), ...STANDS]
    for (const from of STANDS)
      for (const to of targets) {
        if (from === to) continue
        const bad = crosses(from, findPath(NAV, from, to))
        expect(bad, `${from} → ${to}`).toBeNull()
        expect(crosses(to, findPath(NAV, to, from)), `${to} → ${from}`).toBeNull()
      }
  }, 60_000)
})
