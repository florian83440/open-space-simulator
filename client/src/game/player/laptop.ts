import { TransformNode } from '@/game/babylon'
import { keepSeparate, noShadow, type Builder } from '../world/builder'
import type { Seat } from '../world/seats'
import { texturedMat } from '../world/textures'

/**
 * Portable du joueur posé devant lui quand il l'ouvre (sur la table, ou sur les genoux dans un
 * canapé). Repère local : l'utilisateur est côté -z, l'écran se lève côté +z.
 */
export class LaptopProp {
  private readonly root: TransformNode

  constructor(b: Builder) {
    const root = new TransformNode('laptop', b.scene)
    const shell = b.mat('#9aa1a8', { specular: 0.6, gloss: 96 })
    const parts = [
      b.box('lbase', [0.34, 0.016, 0.23], [0, 0.008, 0], shell, root),
      b.box('lkeys', [0.29, 0.002, 0.1], [0, 0.017, 0.03], '#22262b', root),
      b.box('lpad', [0.1, 0.002, 0.06], [0, 0.017, -0.07], '#7d848b', root),
    ]
    const lid = new TransformNode('llid', b.scene)
    lid.parent = root
    lid.position.set(0, 0.016, 0.115)
    lid.rotation.x = 0.32
    parts.push(
      b.box('lback', [0.34, 0.22, 0.008], [0, 0.11, 0], shell, lid),
      noShadow(b.box('lscreen', [0.31, 0.19, 0.002], [0, 0.112, -0.005], texturedMat(b, 'screen', { emissive: 0.9 }), lid)),
    )
    for (const p of parts) keepSeparate(p)
    root.setEnabled(false)
    this.root = root
  }

  /** Pose le portable devant la place `s` (ou le range si null). */
  place(s: Seat | null) {
    if (!s) {
      this.root.setEnabled(false)
      return
    }
    const dist = s.table?.dist ?? 0.28
    const y = s.table?.y ?? s.seatTop + 0.17
    this.root.position.set(s.chairX + Math.sin(s.faceY) * dist, y, s.chairZ + Math.cos(s.faceY) * dist)
    this.root.rotation.y = s.faceY
    this.root.setEnabled(true)
  }
}
