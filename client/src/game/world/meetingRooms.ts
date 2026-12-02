import { TransformNode } from '@/game/babylon'
import { COL, noShadow, type Builder } from './builder'
import { officeChair } from './furniture'
import { texturedMat } from './textures'

const ROOM_W = 7
const ROOM_D = 6
const GLASS_H = 2.6
const BASE = 0.3

/**
 * Salle de réunion vitrée à cadre alu : paroi au fond et sur les côtés, porte au centre de la
 * façade côté open space. Table, 6 fauteuils et un écran mural.
 */
function meetingRoom(b: Builder, x: number, z: number) {
  const root = new TransformNode('room', b.scene)
  root.position.set(x, 0, z)
  const glass = b.mat(COL.glass, { alpha: 0.18, specular: 0.6, gloss: 128 })
  const alu = b.mat(COL.alu, { specular: 0.4, gloss: 64 })
  const yMid = GLASS_H / 2 + BASE

  /** Pan vitré de longueur `len`, centré en (px, pz), orienté selon x ou z. */
  const pane = (len: number, px: number, pz: number, alongX: boolean) => {
    const size = (w: number, h: number) => (alongX ? ([len, h, w] as const) : ([w, h, len] as const))
    noShadow(b.solid('glass', size(0.03, GLASS_H), [px, yMid, pz], glass, root))
    b.box('rail', size(0.07, 0.05), [px, BASE, pz], alu, root)
    b.box('rail', size(0.07, 0.05), [px, BASE + GLASS_H, pz], alu, root)
    for (const e of [-len / 2, len / 2]) {
      const [ex, ez] = alongX ? [px + e, pz] : [px, pz + e]
      b.box('post', [0.06, GLASS_H + BASE, 0.06], [ex, (GLASS_H + BASE) / 2, ez], alu, root)
    }
  }
  b.box('kick', [ROOM_W, BASE, 0.1], [0, BASE / 2, ROOM_D / 2], COL.wall2, root)
  pane(ROOM_W, 0, ROOM_D / 2, true)
  pane(ROOM_D, -ROOM_W / 2, 0, false)
  pane(ROOM_D, ROOM_W / 2, 0, false)
  pane(2.3, -2.35, -ROOM_D / 2, true)
  pane(2.3, 2.35, -ROOM_D / 2, true)
  b.box('lintel', [2.4, 0.08, 0.07], [0, BASE + GLASS_H, -ROOM_D / 2], alu, root)

  // Table + pieds
  b.solid('mtable', [3.2, 0.05, 1.3], [0, 0.74, 0], texturedMat(b, 'wood', { specular: 0.2, gloss: 48 }), root)
  b.box('mleg', [0.08, 0.7, 1.0], [-1.2, 0.36, 0], COL.metal, root)
  b.box('mleg', [0.08, 0.7, 1.0], [1.2, 0.36, 0], COL.metal, root)

  // Fauteuils tournés vers la table
  for (const sz of [-0.9, 0, 0.9]) {
    officeChair(b, root, -2.0, sz, -Math.PI / 2, COL.chairFabric)
    officeChair(b, root, 2.0, sz, Math.PI / 2, COL.chairFabric)
  }

  // Écran mural au fond
  b.box('tvframe', [1.9, 1.08, 0.05], [0, 1.65, ROOM_D / 2 - 0.08], COL.screenBezel, root)
  b.box('tv', [1.82, 1.0, 0.01], [0, 1.65, ROOM_D / 2 - 0.108], b.mat('#1e3a5f', { emissive: 0.6 }), root)
  return root
}

export function buildMeetingRooms(b: Builder) {
  meetingRoom(b, -13, 10)
  meetingRoom(b, -4.5, 10)
}
