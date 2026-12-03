import { describe, expect, it } from 'vitest'
import { COLUMNS, ISLANDS, NAV, NPC_SPOTS, SERVER_ROOM } from '@/game/world/layout'
import { findPath, type P2 } from './nav'

// Obstacles du plan réel (rectangles x0, x1, z0, z1) : plateaux des îlots, poteaux, mange-debout,
// kanban, imprimante, salle serveurs. Un PNJ (≈ 25 cm de rayon) ne doit jamais les traverser.
const R = 0.22
const OBSTACLES: [number, number, number, number][] = [
  ...ISLANDS.map((i) => [i.x - 2.4, i.x + 2.4, i.z - 0.8, i.z + 0.8] as [number, number, number, number]),
  ...COLUMNS.map(([x, z]) => [x - 0.28, x + 0.28, z - 0.28, z + 0.28] as [number, number, number, number]),
  [15.9, 16.7, -12.2, -9.8],
  [9.55, 9.65, -3.3, -1.1],
  [9.47, 10.13, 2.07, 2.73],
  [SERVER_ROOM.x0, SERVER_ROOM.x1, SERVER_ROOM.z0, SERVER_ROOM.z1],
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
// debout 0,75 m plus loin).
const STANDS: P2[] = ISLANDS.flatMap((i) =>
  [-1, 1].flatMap((side) => [-1, 0, 1].map((c) => [i.x + c * 1.6, i.z + side * (0.4 + 0.9 + 0.75)] as P2)),
)

describe('trajets des PNJ sur le plan réel', () => {
  it('le graphe d’allées ne traverse aucun obstacle', () => {
    for (const [i, j] of NAV.edges) expect(crosses(NAV.nodes[i]!, [NAV.nodes[j]!])).toBeNull()
  })
  it('de chaque poste à chaque lieu (et retour) sans traverser de mobilier', () => {
    const targets = [...NPC_SPOTS.map((s) => s.pos), ...STANDS]
    for (const from of STANDS)
      for (const to of targets) {
        if (from === to) continue
        const bad = crosses(from, findPath(NAV, from, to))
        expect(bad, `${from} → ${to}`).toBeNull()
        expect(crosses(to, findPath(NAV, to, from)), `${to} → ${from}`).toBeNull()
      }
  })
})
