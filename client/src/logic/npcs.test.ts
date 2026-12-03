import { describe, expect, it } from 'vitest'
import { findPath, projectOnGraph, type NavGraph } from './nav'
import { NpcSim, type Spot } from './npcs'

// Allée en L : (0,0) → (10,0) → (10,10)
const G: NavGraph = { nodes: [[0, 0], [10, 0], [10, 10]], edges: [[0, 1], [1, 2]] }

describe('nav', () => {
  it('projette un point sur l’allée la plus proche', () => {
    expect(projectOnGraph(G, [4, 2]).point).toEqual([4, 0])
    expect(projectOnGraph(G, [12, 6]).point).toEqual([10, 6])
  })
  it('longe les allées au lieu de couper', () => {
    const p = findPath(G, [2, -1], [11, 8])
    expect(p).toEqual([[2, 0], [10, 0], [10, 8], [11, 8]])
  })
  it('même allée : rejoindre, longer, sortir', () => {
    expect(findPath(G, [1, 1], [6, 1])).toEqual([[1, 0], [6, 0], [6, 1]])
  })
})

const SPOTS: Spot[] = [{ id: 'cafe', activity: 'cafe', pos: [11, 9], yaw: 0, dwell: [5, 5], weight: 1 }]
const seat = (x: number) => ({ chair: [x, -2] as const, stand: [x, -1] as const, faceY: Math.PI })

describe('NpcSim', () => {
  it('est reproductible avec la même graine', () => {
    const run = () => {
      const s = new NpcSim({ graph: G, spots: SPOTS, seats: [seat(1), seat(3), seat(5)], seed: 3 })
      for (let i = 0; i < 2000; i++) s.step(0.1)
      return s.agents.map((a) => [a.state, a.pos.map((v) => v.toFixed(3))])
    }
    expect(run()).toEqual(run())
  })

  it('ne fait jamais lever trop de monde à la fois et ramène chacun à sa place', () => {
    const s = new NpcSim({ graph: G, spots: SPOTS, seats: [1, 2, 3, 4, 5, 6].map(seat), seed: 9, maxAway: 2, seated: [5, 10] })
    let sawTrip = false
    for (let i = 0; i < 6000; i++) {
      s.step(0.1)
      expect(s.away).toBeLessThanOrEqual(2)
      if (s.agents.some((a) => a.state === 'sur-place')) sawTrip = true
    }
    expect(sawTrip).toBe(true)
    for (const a of s.agents) if (a.state === 'assis') expect(a.pos).toEqual([a.seat.chair[0], a.seat.chair[1]])
  })

  it('un endroit n’accueille qu’un PNJ à la fois', () => {
    const s = new NpcSim({ graph: G, spots: SPOTS, seats: [1, 2, 3].map(seat), seed: 1, maxAway: 3, seated: [1, 2], chatWeight: 0 })
    for (let i = 0; i < 3000; i++) {
      s.step(0.1)
      expect(s.agents.filter((a) => a.spot?.id === 'cafe').length).toBeLessThanOrEqual(1)
    }
  })
})

describe('NpcSim.gather (incident)', () => {
  it('envoie le PNJ assis le plus proche à chaque endroit, au-delà de la limite habituelle', () => {
    const spots: Spot[] = [
      { id: 'ecran1', activity: 'kanban', pos: [10, 5], yaw: 0, dwell: [5, 5], weight: 0 },
      { id: 'ecran2', activity: 'kanban', pos: [10, 6], yaw: 0, dwell: [5, 5], weight: 0 },
    ]
    const s = new NpcSim({ graph: G, spots: SPOTS, seats: [1, 5, 9].map(seat), seed: 4, maxAway: 0 })
    expect(s.gather(spots)).toBe(2)
    expect(s.agents.map((a) => a.spot?.id ?? null)).toEqual([null, 'ecran2', 'ecran1'])
    // Déjà occupés : personne de plus.
    expect(s.gather(spots)).toBe(0)
    for (let i = 0; i < 400; i++) s.step(0.1)
    expect(s.agents.every((a) => a.state === 'assis')).toBe(true)
  })
})

describe('routine d’un manager', () => {
  it('va bien plus souvent à ses lieux préférés (kanban de son équipe)', () => {
    const spots: Spot[] = [
      { id: 'cafe', activity: 'cafe', pos: [11, 9], yaw: 0, dwell: [2, 2], weight: 1 },
      { id: 'kanban-a', activity: 'kanban', pos: [9, 1], yaw: 0, dwell: [2, 2], weight: 1 },
    ]
    const manager = { ...seat(1), prefer: { 'kanban-a': 8 } }
    const s = new NpcSim({ graph: G, spots, seats: [manager], seed: 5, seated: [1, 2], chatWeight: 0 })
    const visits: Record<string, number> = { cafe: 0, 'kanban-a': 0 }
    let last: string | null = null
    for (let i = 0; i < 20000; i++) {
      s.step(0.1)
      const id = s.agents[0]!.spot?.id ?? null
      if (id && id !== last) visits[id]!++
      last = id
    }
    expect(visits['kanban-a']!).toBeGreaterThan(visits.cafe! * 3)
  })
})
