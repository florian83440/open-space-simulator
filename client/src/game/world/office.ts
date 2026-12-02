import { Color3, Color4, DirectionalLight, HemisphericLight, Vector3 } from '@/game/babylon'
import { COL, type Builder } from './builder'

/** Dimensions de l'open space (x : largeur, z : profondeur). */
export const OFFICE = { width: 42, depth: 30, wallHeight: 4 } as const

/** Ambiance, lumières, sol, moquette et murs extérieurs. */
export function buildOffice(b: Builder) {
  const { scene } = b
  scene.clearColor = new Color4(0.66, 0.74, 0.86, 1)
  scene.collisionsEnabled = true
  scene.ambientColor = new Color3(0.6, 0.6, 0.6)

  const hemi = new HemisphericLight('h', new Vector3(0, 1, 0), scene)
  hemi.intensity = 0.9
  hemi.groundColor = new Color3(0.5, 0.55, 0.6)
  const dir = new DirectionalLight('d', new Vector3(-0.5, -1, -0.4), scene)
  dir.position = new Vector3(20, 30, 20)
  dir.intensity = 0.55

  const { width: W, depth: D, wallHeight: h } = OFFICE
  const floor = b.ground('floor', W, D, COL.floor)
  floor.checkCollisions = true
  const carpet = b.ground('carpet', W - 10, 12, COL.carpet)
  carpet.position.set(0, 0.02, -3)

  b.solid('wall', { width: W, height: h, depth: 0.4 }, [0, h / 2, -D / 2], COL.wall)
  b.solid('wall', { width: W, height: h, depth: 0.4 }, [0, h / 2, D / 2], COL.wall2)
  b.solid('wall', { width: 0.4, height: h, depth: D }, [-W / 2, h / 2, 0], COL.wall2)
  b.solid('wall', { width: 0.4, height: h, depth: D }, [W / 2, h / 2, 0], COL.wall2)
}
