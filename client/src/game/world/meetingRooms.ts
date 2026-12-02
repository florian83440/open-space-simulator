import { TransformNode } from '@/game/babylon'
import { COL, type Builder } from './builder'

const ROOM_W = 7
const ROOM_D = 6
const GLASS_H = 2.6

/** Salle de réunion vitrée : paroi pleine au fond, porte au centre de la façade côté open space. */
function meetingRoom(b: Builder, x: number, z: number) {
  const root = new TransformNode('room', b.scene)
  root.position.set(x, 0, z)
  const glass = (w: number, d: number, px: number, pz: number) =>
    b.solid('g', { width: w, height: GLASS_H, depth: d }, [px, GLASS_H / 2 + 0.3, pz], COL.glass, root, 0.26)

  b.box('base', { width: ROOM_W, height: 0.5, depth: 0.1 }, [0, 0.25, ROOM_D / 2], COL.wall2, root)
  glass(ROOM_W, 0.1, 0, ROOM_D / 2)
  glass(0.1, ROOM_D, -ROOM_W / 2, 0)
  glass(0.1, ROOM_D, ROOM_W / 2, 0)
  glass(2.3, 0.1, -2.35, -ROOM_D / 2)
  glass(2.3, 0.1, 2.35, -ROOM_D / 2)

  b.solid('mtable', { width: 3.2, height: 0.15, depth: 1.4 }, [0, 0.8, 0], COL.meetTable, root)
  b.box('mleg', { width: 3, height: 0.75, depth: 0.1 }, [0, 0.4, 0], '#4a3722', root)
  for (const sx of [-1, 1])
    for (const sz of [-1, 0, 1])
      b.box('mc', { width: 0.45, height: 0.5, depth: 0.45 }, [sx * 2.1, 0.5, sz * 0.9], COL.chair, root)
  return root
}

export function buildMeetingRooms(b: Builder) {
  meetingRoom(b, -13, 10)
  meetingRoom(b, -4.5, 10)
}
