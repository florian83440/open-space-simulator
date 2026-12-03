import {
  Color3,
  Color4,
  CreatePlane,
  DirectionalLight,
  HemisphericLight,
  ImageProcessingConfiguration,
  Vector3,
} from '@/game/babylon'
import { COL, noShadow, type Builder } from './builder'
import { COLUMNS, ENTRANCE, ISLANDS, KITCHEN, OPEN_SPACE, inRect } from './layout'
import { texturedMat } from './textures'

/** Dimensions de l'étage (x : largeur, z : profondeur, y : hauteur sous plafond). */
export const OFFICE = { width: 42, depth: 30, height: 3 } as const

const WALL_T = 0.3
/** Trame des montants de façade (m). */
const MULLION_STEP = 1.5

/**
 * Enveloppe de l'étage : lumières, sols, murs pleins (nord, est avec la porte d'entrée), façades
 * vitrées (sud, ouest) sur une vue de ville, poteaux, faux plafond et luminaires.
 */
export function buildOffice(b: Builder) {
  const { scene } = b
  const { width: W, depth: D, height: H } = OFFICE

  scene.clearColor = new Color4(0.78, 0.86, 0.93, 1)
  const ip = scene.imageProcessingConfiguration
  ip.toneMappingEnabled = true
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
  ip.exposure = 1.05
  ip.contrast = 1.12

  // Intérieur : ambiance forte et homogène (plafonniers + lumière renvoyée), plus une lumière
  // principale venue des façades vitrées qui donne les ombres sous le mobilier.
  const hemi = new HemisphericLight('ambient', new Vector3(0, 1, 0), scene)
  hemi.intensity = 0.95
  hemi.diffuse = new Color3(1, 0.98, 0.95)
  hemi.groundColor = new Color3(0.62, 0.6, 0.57)
  hemi.specular = new Color3(0.15, 0.15, 0.15)
  const sun = new DirectionalLight('key', new Vector3(0.25, -1, 0.18).normalize(), scene)
  sun.position = new Vector3(-8, 30, -8)
  sun.intensity = 0.55
  sun.diffuse = new Color3(1, 0.96, 0.9)

  // Sols : vinyle partout, moquette en dalles sur l'open space.
  const floor = noShadow(b.ground('floor', W, D, texturedMat(b, 'vinyl', { uScale: W / 0.6, vScale: D / 0.6 })))
  floor.checkCollisions = true
  const os = OPEN_SPACE
  const cw = os.x1 - os.x0
  const cd = os.z1 - os.z0
  const carpet = noShadow(b.ground('carpet', cw, cd, texturedMat(b, 'carpet', { uScale: cw, vScale: cd })))
  carpet.position.set((os.x0 + os.x1) / 2, 0.006, (os.z0 + os.z1) / 2)

  const paint = texturedMat(b, 'paint', { uScale: 8, vScale: 1 })
  const paint2 = b.mat(COL.wall2, { specular: 0.04 })
  const baseboard = b.mat(COL.baseboard)
  /** Mur plein (bloque le joueur) avec plinthe. */
  const wall = (len: number, x: number, z: number, alongX: boolean, p = paint) => {
    const size = (t: number, h: number) => (alongX ? ([len, h, t] as const) : ([t, h, len] as const))
    b.solid('wall', size(WALL_T, H), [x, H / 2, z], p)
    b.box('baseboard', size(WALL_T + 0.04, 0.1), [x, 0.05, z], baseboard)
  }

  // Mur nord (salles de réunion, salle serveurs) et mur est percé de la porte d'entrée.
  wall(W, 0, D / 2, true)
  const dz0 = ENTRANCE.z - ENTRANCE.width / 2
  const dz1 = ENTRANCE.z + ENTRANCE.width / 2
  wall(dz0 + D / 2, W / 2, (-D / 2 + dz0) / 2, false, paint2)
  wall(D / 2 - dz1, W / 2, (dz1 + D / 2) / 2, false, paint2)
  b.solid('lintel', [WALL_T, H - 2.3, ENTRANCE.width], [W / 2, (H + 2.3) / 2, ENTRANCE.z], paint2)
  // Mur ouest plein derrière la salle de réunion 1 (le reste est vitré).
  wall(6, -W / 2, 12, false)

  // Façades vitrées : allège basse, montants alu, verre toute hauteur.
  const glass = b.mat('#cfe3f2', { alpha: 0.1, specular: 0.9, gloss: 200 })
  const alu = b.mat('#5d646c', { specular: 0.4, gloss: 64 })
  const curtain = (len: number, x: number, z: number, alongX: boolean) => {
    const size = (t: number, h: number) => (alongX ? ([len, h, t] as const) : ([t, h, len] as const))
    noShadow(b.solid('curtain', size(0.04, H), [x, H / 2, z], glass))
    b.box('upstand', size(0.22, 0.12), [x, 0.06, z], alu)
    b.box('transom', size(0.12, 0.08), [x, H - 0.25, z], alu)
    const n = Math.round(len / MULLION_STEP)
    for (let i = 0; i <= n; i++) {
      const t = -len / 2 + (i * len) / n
      b.box('mullion', [0.08, H, 0.08], alongX ? [x + t, H / 2, z] : [x, H / 2, z + t], alu)
    }
  }
  curtain(W, 0, -D / 2, true)
  curtain(24, -W / 2, -3, false)

  // Vue sur la ville (texture non éclairée, loin derrière les vitres).
  const city = texturedMat(b, 'skyline', { unlit: true })
  const view = (x: number, z: number, rotY: number) => {
    const p = noShadow(CreatePlane('city', { width: 220, height: 70 }, scene))
    p.material = city
    p.position.set(x, 4, z)
    p.rotation.y = rotY
    p.isPickable = false
  }
  view(0, -62, Math.PI)
  view(-62, 0, -Math.PI / 2)

  // Poteaux porteurs habillés, avec plinthe.
  const concrete = b.mat('#e9e6e0', { specular: 0.05 })
  for (const [x, z] of COLUMNS) {
    b.solid('column', [0.55, H, 0.55], [x, H / 2, z], concrete)
    b.box('colbase', [0.59, 0.1, 0.59], [x, 0.05, z], baseboard)
  }

  // Faux plafond + dalles lumineuses (hors îlots, qui ont des suspensions linéaires).
  const ceil = noShadow(
    b.ground('ceiling', W, D, texturedMat(b, 'ceiling', { uScale: W / 0.6, vScale: D / 0.6, emissive: 0.7 })),
  )
  ceil.rotation.x = Math.PI
  ceil.position.y = H
  const panel = b.mat('#ffffff', { emissive: 1, specular: 0 })
  for (let x = -18; x <= 18; x += 4.2)
    for (let z = -13; z <= 13; z += 4.2) {
      const nearIsland = ISLANDS.some((i) => Math.abs(x - i.x) < 3 && Math.abs(z - i.z) < 2.6)
      if (!nearIsland || inRect(KITCHEN, x, z)) noShadow(b.box('lightpanel', [1.2, 0.02, 0.6], [x, H - 0.012, z], panel))
    }

  return { sun }
}
