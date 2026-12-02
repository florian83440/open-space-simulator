import {
  Color3,
  Color4,
  DirectionalLight,
  HemisphericLight,
  ImageProcessingConfiguration,
  Vector3,
} from '@/game/babylon'
import { COL, noShadow, type Builder } from './builder'
import { texturedMat } from './textures'

/** Dimensions de l'open space (x : largeur, z : profondeur, y : hauteur sous plafond). */
export const OFFICE = { width: 42, depth: 30, height: 3 } as const

const WALL_T = 0.3

/** Lumière, sol, moquette, murs, plinthes, fenêtres, faux plafond et dalles lumineuses. */
export function buildOffice(b: Builder) {
  const { scene } = b
  const { width: W, depth: D, height: H } = OFFICE

  scene.clearColor = new Color4(0.74, 0.84, 0.94, 1)
  const ip = scene.imageProcessingConfiguration
  ip.toneMappingEnabled = true
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
  ip.exposure = 1.05
  ip.contrast = 1.12

  // Intérieur : lumière d'ambiance forte et homogène (plafonniers + lumière renvoyée par les
  // murs), plus une lumière principale presque verticale qui donne les ombres sous le mobilier.
  const hemi = new HemisphericLight('ambient', new Vector3(0, 1, 0), scene)
  hemi.intensity = 0.95
  hemi.diffuse = new Color3(1, 0.98, 0.95)
  hemi.groundColor = new Color3(0.62, 0.6, 0.57)
  hemi.specular = new Color3(0.15, 0.15, 0.15)
  const sun = new DirectionalLight('key', new Vector3(0.22, -1, 0.12).normalize(), scene)
  sun.position = new Vector3(-6, 30, -4)
  sun.intensity = 0.5
  sun.diffuse = new Color3(1, 0.96, 0.9)

  // Sol
  const floor = noShadow(b.ground('floor', W, D, texturedMat(b, 'vinyl', { uScale: W / 0.6, vScale: D / 0.6 })))
  floor.checkCollisions = true
  const carpet = noShadow(b.ground('carpet', W - 10, 12, texturedMat(b, 'carpet', { uScale: W - 10, vScale: 12 })))
  carpet.position.set(0, 0.01, -3)

  // Murs + plinthes
  const wall = (w: number, d: number, x: number, z: number, color: string) => {
    b.solid('wall', [w, H, d], [x, H / 2, z], color)
    const bw = w > d ? w : WALL_T + 0.04
    const bd = w > d ? WALL_T + 0.04 : d
    b.box('baseboard', [bw, 0.1, bd], [x, 0.05, z], COL.baseboard)
  }
  wall(W, WALL_T, 0, -D / 2, COL.wall)
  wall(W, WALL_T, 0, D / 2, COL.wall2)
  wall(WALL_T, D, -W / 2, 0, COL.wall)
  wall(WALL_T, D, W / 2, 0, COL.wall2)

  // Fenêtres sur le mur gauche (vue sur un ciel clair)
  const sky = b.mat('#eaf5ff', { emissive: 1, specular: 0 })
  const frame = b.mat(COL.alu, { specular: 0.4, gloss: 64 })
  const wx = -W / 2 + WALL_T / 2 + 0.02
  for (const z of [-10, -4, 2, 8]) {
    noShadow(b.box('pane', [0.02, 1.7, 4.2], [wx, 1.75, z], sky))
    b.box('sill', [0.16, 0.06, 4.4], [wx + 0.06, 0.88, z], frame)
    b.box('head', [0.1, 0.06, 4.4], [wx + 0.03, 2.62, z], frame)
    for (const dz of [-2.13, -0.7, 0.7, 2.13]) b.box('mullion', [0.08, 1.7, 0.06], [wx + 0.03, 1.75, z + dz], frame)
  }

  // Faux plafond + dalles lumineuses
  const ceil = noShadow(
    b.ground('ceiling', W, D, texturedMat(b, 'ceiling', { uScale: W / 0.6, vScale: D / 0.6, emissive: 0.7 })),
  )
  ceil.rotation.x = Math.PI
  ceil.position.y = H
  const panel = b.mat('#ffffff', { emissive: 1, specular: 0 })
  for (let x = -16; x <= 16; x += 4)
    for (let z = -12; z <= 12; z += 4) noShadow(b.box('lightpanel', [1.2, 0.02, 0.6], [x, H - 0.012, z], panel))

  return { sun }
}
