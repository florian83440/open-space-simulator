import { Matrix, Mesh, TransformNode, Vector3, VertexData, type Material } from '@/game/babylon'
import { seededRng, type Rng } from '@/logic/random'
import type { Builder, Vec3 } from './builder'
import { texturedMat } from './textures'

/**
 * Plantes d'intérieur en feuilles découpées (texture « leaf » / « blade » à fond transparent) :
 * chaque feuille est une petite bande pliée sur sa nervure et arquée. Toutes les feuilles d'une
 * plante forment un seul mesh, fusionné ensuite avec les autres plantes (même matériau).
 */

interface LeafSpec {
  /** Point d'attache (repère de la plante). */
  at: Vec3
  /** Direction vers laquelle la feuille s'ouvre (0 = +z). */
  yaw: number
  /** Inclinaison depuis la verticale (0 = dressée, π/2 = à plat). */
  tilt: number
  len: number
  wid: number
  /** Retombée de la pointe (fraction de la longueur). */
  droop?: number
  /** Pli en V le long de la nervure (fraction de la largeur). */
  fold?: number
  /** Rotation de la feuille sur son axe. */
  twist?: number
}

const ROWS = 4

function leaves(b: Builder, name: string, specs: LeafSpec[], mat: Material, parent: TransformNode): Mesh {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const p = new Vector3()
  for (const l of specs) {
    const m = Matrix.RotationY(l.twist ?? 0)
      .multiply(Matrix.RotationX(l.tilt))
      .multiply(Matrix.RotationY(l.yaw))
      .multiply(Matrix.Translation(l.at[0], l.at[1], l.at[2]))
    const base = positions.length / 3
    const droop = l.droop ?? 0.25
    const fold = l.fold ?? 0.12
    for (let r = 0; r <= ROWS; r++) {
      const t = r / ROWS
      for (let c = 0; c <= 2; c++) {
        const u = c / 2
        p.set((u - 0.5) * l.wid, t * l.len, droop * t * t * l.len - (c === 1 ? 0 : fold * l.wid))
        Vector3.TransformCoordinatesToRef(p, m, p)
        positions.push(p.x, p.y, p.z)
        uvs.push(u, t)
      }
    }
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < 2; c++) {
        const a = base + r * 3 + c
        indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4)
      }
  }
  const normals: number[] = []
  VertexData.ComputeNormals(positions, indices, normals)
  const vd = new VertexData()
  vd.positions = positions
  vd.indices = indices
  vd.normals = normals
  vd.uvs = uvs
  const mesh = new Mesh(name, b.scene)
  vd.applyToMesh(mesh)
  mesh.material = mat
  mesh.parent = parent
  mesh.isPickable = false
  return mesh
}

const LEAF_TINTS = ['#ffffff', '#e4efd6', '#d6e6dc']

/** Pot conique avec rebord et terreau. */
function pot(b: Builder, p: TransformNode, rng: Rng, h: number, d: number) {
  const pick = rng()
  const body =
    pick < 0.4
      ? b.mat('#ebe7df', { specular: 0.35, gloss: 72 })
      : pick < 0.75
        ? b.mat('#3b4046', { specular: 0.3, gloss: 56 })
        : texturedMat(b, 'paint', { tint: '#b46a4a' })
  b.cyl('pot', { h, dTop: d, dBottom: d * 0.76, t: 24 }, [0, h / 2, 0], body, p)
  b.blocker([d, Math.max(h, 1.2), d], [0, 0, 0], p)
  b.cyl('potrim', { h: 0.04, d: d + 0.03, t: 24 }, [0, h - 0.02, 0], body, p)
  b.cyl('soil', { h: 0.01, d: d - 0.03, t: 20 }, [0, h - 0.025, 0], texturedMat(b, 'soil', { uScale: 2, vScale: 2 }), p)
}

/** Ficus : tronc, branches, couronne fournie de petites feuilles ovales. */
function ficus(b: Builder, p: TransformNode, rng: Rng) {
  const h = 0.45
  pot(b, p, rng, h, 0.44)
  const bark = b.mat('#5a4331', { specular: 0.05 })
  b.cyl('trunk', { h: 0.75, dTop: 0.03, dBottom: 0.05, t: 8 }, [0, h + 0.37, 0], bark, p)
  const crown: [number, number, number][] = []
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rng() * 0.8
    const len = 0.3 + rng() * 0.15
    const y0 = h + 0.45 + i * 0.1
    const br = b.cyl('branch', { h: len, dTop: 0.012, dBottom: 0.022, t: 6 }, [0, 0, 0], bark, p)
    const tilt = 0.6 + rng() * 0.4
    // Branche inclinée vers l'extérieur : centre au milieu du segment.
    const dx = Math.sin(a) * Math.sin(tilt)
    const dz = Math.cos(a) * Math.sin(tilt)
    br.position.set((dx * len) / 2, y0 + (Math.cos(tilt) * len) / 2, (dz * len) / 2)
    br.rotation.set(tilt, a, 0)
    crown.push([dx * len, y0 + Math.cos(tilt) * len, dz * len])
  }
  crown.push([0, h + 0.85, 0])
  const specs: LeafSpec[] = []
  for (let i = 0; i < 220; i++) {
    const c = crown[i % crown.length]!
    // Feuilles réparties sur une boule autour de chaque bout de branche, tournées vers l'extérieur.
    const th = rng() * Math.PI * 2
    const ph = Math.acos(1 - 2 * rng())
    const r = 0.08 + rng() * 0.18
    const x = c[0] + Math.sin(ph) * Math.cos(th) * r
    const y = c[1] + Math.cos(ph) * r * 0.8 + 0.05
    const z = c[2] + Math.sin(ph) * Math.sin(th) * r
    specs.push({
      at: [x, y, z],
      yaw: Math.atan2(x, z) + (rng() - 0.5) * 1.2,
      tilt: 0.7 + rng() * 1.1,
      len: 0.13 + rng() * 0.05,
      wid: 0.075 + rng() * 0.02,
      droop: 0.2 + rng() * 0.2,
      twist: (rng() - 0.5) * 0.8,
    })
  }
  leaves(b, 'ficus', specs, texturedMat(b, 'leaf', { tint: LEAF_TINTS[Math.floor(rng() * 3)], specular: 0.25, gloss: 40 }), p)
}

/** Dracaena : trois cannes de hauteurs différentes, chacune coiffée d'une touffe de longues feuilles. */
function dracaena(b: Builder, p: TransformNode, rng: Rng) {
  const h = 0.5
  pot(b, p, rng, h, 0.42)
  const cane = b.mat('#7a6a52', { specular: 0.05 })
  const specs: LeafSpec[] = []
  ;[0.55, 0.85, 1.15].forEach((ch, k) => {
    const a = (k / 3) * Math.PI * 2 + rng()
    const ox = Math.sin(a) * 0.07
    const oz = Math.cos(a) * 0.07
    b.cyl('cane', { h: ch, d: 0.04, t: 8 }, [ox, h + ch / 2, oz], cane, p)
    for (let i = 0; i < 18; i++) {
      const yaw = (i / 18) * Math.PI * 2 * 2.4 + rng() * 0.5
      specs.push({
        at: [ox, h + ch - 0.02 + (i / 18) * 0.12, oz],
        yaw,
        tilt: 0.25 + (1 - i / 18) * 1.0 + rng() * 0.2,
        len: 0.32 + rng() * 0.16,
        wid: 0.045 + rng() * 0.01,
        droop: 0.35 + rng() * 0.2,
        fold: 0.18,
      })
    }
  })
  leaves(b, 'dracaena', specs, texturedMat(b, 'blade', { tint: '#c8e6b4', specular: 0.2, gloss: 40 }), p)
}

/** Sansevieria : touffe basse de lames dressées. */
function sansevieria(b: Builder, p: TransformNode, rng: Rng) {
  const h = 0.36
  pot(b, p, rng, h, 0.46)
  const specs: LeafSpec[] = []
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2
    const r = rng() * 0.12
    specs.push({
      at: [Math.sin(a) * r, h - 0.03, Math.cos(a) * r],
      yaw: a + (rng() - 0.5) * 0.6,
      tilt: 0.05 + r * 2 + rng() * 0.12,
      len: 0.5 + rng() * 0.35,
      wid: 0.07 + rng() * 0.02,
      droop: 0.04,
      fold: 0.2,
      twist: (rng() - 0.5) * 1.5,
    })
  }
  leaves(b, 'sansevieria', specs, texturedMat(b, 'blade', { specular: 0.3, gloss: 48 }), p)
}

const rng = seededRng(4242)
const KINDS = [ficus, dracaena, sansevieria]

/** Plante en pot (essence tirée à graine). `s` : échelle. */
export function plant(b: Builder, x: number, z: number, s = 1) {
  const p = new TransformNode('plant', b.scene)
  p.position.set(x, 0, z)
  p.scaling.set(s, s, s)
  p.rotation.y = rng() * Math.PI * 2
  KINDS[Math.floor(rng() * KINDS.length)]!(b, p, rng)
}

/** Petite plante grasse de bureau (rosette) dans un godet, posée en `at` (repère de `parent`). */
export function succulent(b: Builder, parent: TransformNode, at: Vec3, rng: Rng) {
  const p = new TransformNode('succulent', b.scene)
  p.parent = parent
  p.position.set(at[0], at[1], at[2])
  b.cyl('minipot', { h: 0.09, dTop: 0.1, dBottom: 0.075, t: 16 }, [0, 0.045, 0], b.mat('#f2efe8', { specular: 0.3, gloss: 64 }), p)
  b.cyl('minisoil', { h: 0.005, d: 0.09, t: 12 }, [0, 0.087, 0], texturedMat(b, 'soil'), p)
  const specs: LeafSpec[] = []
  for (let ring = 0; ring < 3; ring++)
    for (let i = 0; i < 7; i++) {
      specs.push({
        at: [0, 0.088 + ring * 0.008, 0],
        yaw: (i / 7) * Math.PI * 2 + ring * 0.45 + rng() * 0.2,
        tilt: 1.25 - ring * 0.38,
        len: 0.055 - ring * 0.01,
        wid: 0.032 - ring * 0.004,
        droop: 0.1,
        fold: 0.3,
      })
    }
  leaves(b, 'succulentleaves', specs, texturedMat(b, 'leaf', { tint: '#b9d8c6', specular: 0.3, gloss: 48 }), p)
}
