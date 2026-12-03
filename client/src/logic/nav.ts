// Navigation des PNJ sur un graphe d'allées (pur, portable serveur). Les points de départ et
// d'arrivée sont raccordés au segment d'allée le plus proche : on longe l'allée puis on « entre ».

export type P2 = readonly [number, number]

export interface NavGraph {
  nodes: readonly P2[]
  /** Paires d'indices de nœuds reliés en ligne droite (sans obstacle). */
  edges: readonly (readonly [number, number])[]
}

const dist = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Point le plus proche de `p` sur l'ensemble des allées. */
export function projectOnGraph(g: NavGraph, p: P2): { edge: number; point: P2 } {
  let best = { edge: 0, point: g.nodes[0]!, d: Infinity }
  g.edges.forEach(([i, j], e) => {
    const a = g.nodes[i]!
    const b = g.nodes[j]!
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const len2 = dx * dx + dz * dz
    const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len2)) : 0
    const q: P2 = [a[0] + dx * t, a[1] + dz * t]
    const d = dist(p, q)
    if (d < best.d) best = { edge: e, point: q, d }
  })
  return { edge: best.edge, point: best.point }
}

/**
 * Chemin de `from` à `to` : rejoindre l'allée la plus proche, la suivre (plus court chemin), puis
 * quitter l'allée vers la destination. Renvoie la liste des points à atteindre (sans `from`).
 */
export function findPath(g: NavGraph, from: P2, to: P2): P2[] {
  const pa = projectOnGraph(g, from)
  const pb = projectOnGraph(g, to)
  const n = g.nodes.length
  const A = n // nœud temporaire de départ
  const B = n + 1 // nœud temporaire d'arrivée
  const pts: P2[] = [...g.nodes, pa.point, pb.point]
  const adj: number[][] = pts.map(() => [])
  const link = (i: number, j: number) => {
    adj[i]!.push(j)
    adj[j]!.push(i)
  }
  for (const [i, j] of g.edges) link(i, j)
  for (const [tmp, proj] of [[A, pa], [B, pb]] as const) {
    const [i, j] = g.edges[proj.edge]!
    link(tmp, i)
    link(tmp, j)
  }
  if (pa.edge === pb.edge) link(A, B)

  // Dijkstra (graphe minuscule : tableau simple)
  const d = pts.map(() => Infinity)
  const prev = pts.map(() => -1)
  const done = pts.map(() => false)
  d[A] = 0
  for (;;) {
    let u = -1
    for (let k = 0; k < pts.length; k++) if (!done[k] && d[k]! < Infinity && (u < 0 || d[k]! < d[u]!)) u = k
    if (u < 0 || u === B) break
    done[u] = true
    for (const v of adj[u]!) {
      const nd = d[u]! + dist(pts[u]!, pts[v]!)
      if (nd < d[v]!) {
        d[v] = nd
        prev[v] = u
      }
    }
  }
  const chain: P2[] = []
  for (let k = B; k >= 0; k = prev[k]!) {
    chain.unshift(pts[k]!)
    if (k === A) break
  }
  const out: P2[] = []
  for (const p of [...chain, to]) {
    const last = out.length ? out[out.length - 1]! : from
    if (dist(last, p) > 0.05) out.push(p)
  }
  return out
}
