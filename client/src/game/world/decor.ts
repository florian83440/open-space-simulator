import { TransformNode } from '@/game/babylon'
import { COL, type Builder } from './builder'
import { OFFICE } from './office'

function plant(b: Builder, x: number, z: number, s = 1) {
  const p = new TransformNode('pl', b.scene)
  p.position.set(x, 0, z)
  p.scaling.set(s, s, s)
  b.box('pot', { width: 0.5, height: 0.5, depth: 0.5 }, [0, 0.25, 0], COL.pot, p)
  b.box('prim', { width: 0.56, height: 0.1, depth: 0.56 }, [0, 0.5, 0], '#5c3d22', p)
  b.box('bush1', { width: 0.98, height: 0.82, depth: 0.98 }, [0, 0.88, 0], COL.plant, p).rotation.y = 0.4
  b.box('bush2', { width: 0.68, height: 0.68, depth: 0.68 }, [0, 1.5, 0], '#54bd82', p).rotation.y = 0.9
}

function sofa(b: Builder, x: number, z: number, rot: number) {
  const p = new TransformNode('sofa', b.scene)
  p.position.set(x, 0, z)
  p.rotation.y = rot
  b.solid('sb', { width: 2.5, height: 0.42, depth: 0.95 }, [0, 0.3, 0], '#48555f', p)
  b.box('sbk', { width: 2.5, height: 0.72, depth: 0.24 }, [0, 0.76, -0.36], '#48555f', p)
  b.box('sar', { width: 0.26, height: 0.56, depth: 0.95 }, [-1.24, 0.52, 0], '#3c4851', p)
  b.box('sar2', { width: 0.26, height: 0.56, depth: 0.95 }, [1.24, 0.52, 0], '#3c4851', p)
  for (const sx of [-0.75, 0, 0.75])
    b.box('scu', { width: 0.72, height: 0.16, depth: 0.82 }, [sx, 0.55, 0.04], '#6b7a84', p)
}

function cooler(b: Builder, x: number, z: number) {
  const p = new TransformNode('cool', b.scene)
  p.position.set(x, 0, z)
  b.solid('cb', { width: 0.5, height: 1.0, depth: 0.5 }, [0, 0.5, 0], '#e9edf1', p)
  b.box('cbt', { width: 0.42, height: 0.5, depth: 0.42 }, [0, 1.26, 0], COL.glass, p, 0.8)
  b.box('csp', { width: 0.14, height: 0.12, depth: 0.12 }, [0, 0.72, 0.3], '#2b3340', p)
}

const BOOK_COLORS = ['#c0453a', '#2f7f52', '#2b5f9e', '#d19a2b', '#8a4b8a']

function shelf(b: Builder, x: number, z: number) {
  const p = new TransformNode('shelf', b.scene)
  p.position.set(x, 0, z)
  b.solid('sh0', { width: 0.4, height: 2.1, depth: 2.6 }, [0, 1.05, 0], '#6b4a2d', p)
  for (let i = 0; i < 3; i++) b.box('shb', { width: 0.42, height: 0.08, depth: 2.6 }, [0, 0.6 + i * 0.6, 0], '#7d5836', p)
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 4; j++)
      b.box('bk', { width: 0.22, height: 0.42, depth: 0.16 }, [0, 0.88 + i * 0.6, -0.9 + j * 0.5], BOOK_COLORS[(i * 4 + j) % BOOK_COLORS.length], p)
}

function poster(b: Builder, x: number, z: number, rot: number, color: string) {
  const p = new TransformNode('po', b.scene)
  p.position.set(x, 2.1, z)
  p.rotation.y = rot
  b.box('pf', { width: 1.7, height: 1.2, depth: 0.06 }, [0, 0, 0], '#2b2520', p)
  b.box('pi', { width: 1.44, height: 0.96, depth: 0.02 }, [0, 0, 0.05], color, p)
}

/** Plantes, coin détente, fontaine à eau, étagère, affiches. */
export function buildDecor(b: Builder) {
  const W = OFFICE.width
  const D = OFFICE.depth

  plant(b, W / 2 - 1.6, -D / 2 + 1.6, 1.25)
  plant(b, -W / 2 + 1.6, D / 2 - 1.6, 1.1)
  plant(b, W / 2 - 1.6, D / 2 - 1.6, 1.0)
  plant(b, -W / 2 + 1.6, -D / 2 + 1.6, 1.15)
  plant(b, 4.6, -6, 0.8)
  plant(b, 4.6, 1, 0.8)
  plant(b, -15.3, 3.2, 0.7)

  // Coin détente (avant-droit) : tapis, canapé, table basse, plante
  b.ground('rug', 6.5, 4.5, '#2f6f68').position.set(14.5, 0.03, -10.5)
  sofa(b, 14.5, -12.4, 0)
  b.solid('ctab', { width: 1.3, height: 0.1, depth: 0.8 }, [14.5, 0.42, -10.2], COL.deskTop)
  b.box('ctab2', { width: 1.1, height: 0.36, depth: 0.6 }, [14.5, 0.2, -10.2], '#8a5a30')
  plant(b, 18.2, -12.6, 1.2)

  cooler(b, 19.4, -3)
  shelf(b, 20.3, 4.5)

  poster(b, -5, -D / 2 + 0.25, 0, '#2f7f7a')
  poster(b, 1, -D / 2 + 0.25, 0, '#c76b3a')
  poster(b, 7, -D / 2 + 0.25, 0, '#5a6ea0')
}
