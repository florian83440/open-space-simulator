import { TransformNode } from '@/game/babylon'
import { seededRng } from '@/logic/random'
import { COL, type Builder } from './builder'
import { OFFICE } from './office'

const rng = seededRng(77)

/** Plante en pot : pot tronconique, terre, feuillage en boules facettées. */
function plant(b: Builder, x: number, z: number, s = 1) {
  const p = new TransformNode('plant', b.scene)
  p.position.set(x, 0, z)
  p.scaling.set(s, s, s)
  b.cyl('pot', { h: 0.5, dTop: 0.5, dBottom: 0.38 }, [0, 0.25, 0], b.mat(COL.pot, { specular: 0.2 }), p)
  b.cyl('soil', { h: 0.02, d: 0.46 }, [0, 0.49, 0], COL.soil, p)
  b.cyl('trunk', { h: 0.6, d: 0.05, t: 6 }, [0, 0.8, 0], '#5c4330', p)
  const leaves = [b.mat(COL.plant, { specular: 0.15 }), b.mat(COL.plant2, { specular: 0.15 }), b.mat('#2f7347', { specular: 0.15 })]
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2
    const r = 0.08 + rng() * 0.2
    const leaf = b.sphere('leaf', 0.32 + rng() * 0.22, [Math.cos(a) * r, 0.85 + rng() * 0.7, Math.sin(a) * r], leaves[i % 3]!, p, 4)
    leaf.rotation.set(rng() * 3, rng() * 3, 0)
  }
}

/** Canapé trois places. */
function sofa(b: Builder, x: number, z: number, rot: number) {
  const p = new TransformNode('sofa', b.scene)
  p.position.set(x, 0, z)
  p.rotation.y = rot
  const fabric = b.mat('#4a5a63', { specular: 0.02 })
  const dark = b.mat('#3c4a52', { specular: 0.02 })
  b.solid('sbase', [2.5, 0.3, 0.95], [0, 0.25, 0], dark, p)
  b.box('sback', [2.5, 0.6, 0.22], [0, 0.7, -0.37], fabric, p)
  for (const sx of [-1.2, 1.2]) b.box('sarm', [0.22, 0.55, 0.95], [sx, 0.47, 0], dark, p)
  for (const sx of [-0.73, 0, 0.73]) b.box('cushion', [0.72, 0.14, 0.72], [sx, 0.47, 0.08], fabric, p)
  for (const sx of [-0.73, 0, 0.73]) {
    const c = b.box('backcushion', [0.68, 0.42, 0.14], [sx, 0.75, -0.2], fabric, p)
    c.rotation.x = -0.15
  }
  for (const sx of [-1.15, 1.15]) for (const sz of [-0.38, 0.38]) b.cyl('sfoot', { h: 0.1, d: 0.05, t: 8 }, [sx, 0.05, sz], COL.metal, p)
}

/** Fontaine à eau avec bonbonne. */
function cooler(b: Builder, x: number, z: number) {
  const p = new TransformNode('cooler', b.scene)
  p.position.set(x, 0, z)
  b.solid('cbody', [0.34, 1.0, 0.34], [0, 0.5, 0], b.mat('#e9edf1', { specular: 0.3 }), p)
  b.cyl('bottle', { h: 0.45, d: 0.28 }, [0, 1.24, 0], b.mat('#8fc8ff', { alpha: 0.55, specular: 0.6, gloss: 96 }), p)
  b.box('tap', [0.06, 0.05, 0.05], [0, 0.78, 0.19], '#2b3340', p)
  b.box('tray', [0.22, 0.02, 0.1], [0, 0.6, 0.2], '#2b3340', p)
}

const BOOK_COLORS = ['#a8433a', '#2f6f4f', '#2b558e', '#c79a3b', '#6e4a7a', '#d8d2c4']

/** Étagère contre un mur, avec livres de hauteurs variées. */
function shelf(b: Builder, x: number, z: number) {
  const p = new TransformNode('shelf', b.scene)
  p.position.set(x, 0, z)
  const wood = b.mat('#6b4a2d', { specular: 0.1 })
  b.solid('shelfback', [0.04, 2.1, 2.6], [0.17, 1.05, 0], wood, p)
  for (const sz of [-1.28, 1.28]) b.box('shelfside', [0.38, 2.1, 0.04], [0, 1.05, sz], wood, p)
  for (let i = 0; i < 4; i++) b.box('shelfboard', [0.38, 0.03, 2.56], [0, 0.05 + i * 0.66, 0], wood, p)
  for (let i = 0; i < 3; i++) {
    let zz = -1.2
    while (zz < 1.1) {
      const w = 0.04 + rng() * 0.05
      const h = 0.22 + rng() * 0.12
      if (rng() < 0.15) {
        zz += 0.15
        continue
      }
      b.box('book', [0.22, h, w], [0, 0.07 + i * 0.66 + h / 2, zz + w / 2], BOOK_COLORS[Math.floor(rng() * BOOK_COLORS.length)]!, p)
      zz += w + 0.005
    }
  }
}

/** Affiche encadrée avec passe-partout. */
function poster(b: Builder, x: number, z: number, rot: number, color: string) {
  const p = new TransformNode('poster', b.scene)
  p.position.set(x, 1.75, z)
  p.rotation.y = rot
  b.box('frame', [1.3, 0.92, 0.03], [0, 0, 0], '#2b2520', p)
  b.box('mat', [1.2, 0.82, 0.01], [0, 0, 0.018], '#f2efe8', p)
  b.box('art', [1.0, 0.62, 0.01], [0, 0, 0.022], b.mat(color, { specular: 0.3 }), p)
}

/** Plantes, coin détente, fontaine à eau, étagère, affiches. */
export function buildDecor(b: Builder) {
  const W = OFFICE.width
  const D = OFFICE.depth

  plant(b, W / 2 - 1.2, -D / 2 + 1.2, 1.25)
  plant(b, -W / 2 + 1.2, D / 2 - 1.2, 1.1)
  plant(b, W / 2 - 1.2, D / 2 - 1.2, 1.0)
  plant(b, -W / 2 + 1.2, -D / 2 + 1.2, 1.15)
  plant(b, 4.6, -6, 0.8)
  plant(b, 4.6, 1, 0.8)
  plant(b, -15.3, 3.2, 0.7)

  // Coin détente (avant-droit) : tapis, canapé, table basse, plante
  b.ground('rug', 6.5, 4.5, b.mat('#2f6f68', { specular: 0 })).position.set(14.5, 0.015, -10.5)
  sofa(b, 14.5, -12.4, 0)
  b.solid('ctable', [1.3, 0.04, 0.7], [14.5, 0.42, -10.2], b.mat('#3a2a1e', { specular: 0.25, gloss: 64 }))
  for (const sx of [-0.6, 0.6]) b.box('ctleg', [0.04, 0.4, 0.6], [14.5 + sx, 0.2, -10.2], COL.metal)
  plant(b, 18.2, -12.6, 1.2)

  cooler(b, 20.4, -3)
  shelf(b, 20.45, 4.5)

  poster(b, -5, -D / 2 + 0.17, 0, '#2f7f7a')
  poster(b, 1, -D / 2 + 0.17, 0, '#c76b3a')
  poster(b, 7, -D / 2 + 0.17, 0, '#5a6ea0')
}
