import { TransformNode } from '@/game/babylon'
import { COL, type Builder } from './builder'
import { texturedMat } from './textures'

/** Hauteur du dessus d'assise des fauteuils. */
export const SEAT_TOP = 0.44

/**
 * Fauteuil de bureau : piètement 5 branches, vérin, assise, dossier, accoudoirs.
 * Repère local : l'assise fait face à -z (dossier côté +z).
 */
export function officeChair(b: Builder, parent: TransformNode | null, x: number, z: number, rotY: number, fabric: string) {
  const root = new TransformNode('chair', b.scene)
  root.parent = parent
  root.position.set(x, 0, z)
  root.rotation.y = rotY
  const metal = b.mat(COL.metal, { specular: 0.5, gloss: 64 })
  const cloth = texturedMat(b, 'fabric', { tint: fabric, uScale: 2, vScale: 2, specular: 0.02 })

  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5
    const arm = b.box('chairleg', [0.04, 0.03, 0.3], [Math.sin(a) * 0.15, 0.07, Math.cos(a) * 0.15], metal, root)
    arm.rotation.y = a
    b.cyl('caster', { h: 0.04, d: 0.05, t: 8 }, [Math.sin(a) * 0.29, 0.025, Math.cos(a) * 0.29], '#1b1d20', root)
  }
  b.cyl('lift', { h: 0.3, d: 0.05 }, [0, 0.23, 0], metal, root)
  b.box('seat', [0.5, 0.07, 0.48], [0, SEAT_TOP - 0.035, 0], cloth, root)
  const back = b.box('backrest', [0.46, 0.52, 0.06], [0, 0.78, 0.24], cloth, root)
  back.rotation.x = -0.1
  b.box('backbar', [0.05, 0.3, 0.03], [0, 0.48, 0.26], metal, root)
  for (const s of [-1, 1]) {
    b.box('armpost', [0.03, 0.2, 0.03], [s * 0.25, 0.52, 0.02], metal, root)
    b.box('armpad', [0.06, 0.03, 0.26], [s * 0.25, 0.63, 0.0], '#22262b', root)
  }
  return root
}
