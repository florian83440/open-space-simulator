import { TransformNode, Vector3, type Mesh } from '@/game/babylon'
import { COL, type Builder } from '../world/builder'

export interface CharacterParts {
  body: Mesh
  head: Mesh
  armL: Mesh
  armR: Mesh
  legL: Mesh
  legR: Mesh
}

export interface Character {
  root: TransformNode
  parts: CharacterParts
}

const SEATED_LEG_ANGLE = -1.4
/** Hauteur du bassin quand le perso est assis. */
export const SEATED_Y = 0.35

/** Personnage « blocs » low-poly ; bras et jambes pivotent à l'épaule / la hanche. */
export function createCharacter(b: Builder, color: string): Character {
  const root = new TransformNode('char', b.scene)
  /** Membre qui pivote en haut (épaule / hanche), à `pivotY` au-dessus de son centre. */
  const limb = (name: string, w: number, h: number, d: number, x: number, y: number, hex: string, pivotY: number) => {
    const m = b.box(name, { width: w, height: h, depth: d }, [x, y, 0], hex, root)
    m.setPivotPoint(new Vector3(0, pivotY, 0))
    return m
  }
  const parts: CharacterParts = {
    body: b.box('body', { width: 0.5, height: 0.6, depth: 0.3 }, [0, 1.0, 0], color, root),
    head: b.box('head', { width: 0.42, height: 0.42, depth: 0.42 }, [0, 1.52, 0], COL.skin, root),
    armL: limb('armL', 0.16, 0.55, 0.18, -0.37, 1.02, color, 0.27),
    armR: limb('armR', 0.16, 0.55, 0.18, 0.37, 1.02, color, 0.27),
    legL: limb('legL', 0.2, 0.6, 0.22, -0.14, 0.5, COL.pants, 0.3),
    legR: limb('legR', 0.2, 0.6, 0.22, 0.14, 0.5, COL.pants, 0.3),
  }
  return { root, parts }
}

export function setCharacterColor(b: Builder, c: Character, color: string) {
  const m = b.mat(color)
  c.parts.body.material = m
  c.parts.armL.material = m
  c.parts.armR.material = m
}

/** Pose assise : jambes à l'horizontale, bras le long du corps. */
export function poseSeated(p: CharacterParts) {
  p.legL.rotation.x = SEATED_LEG_ANGLE
  p.legR.rotation.x = SEATED_LEG_ANGLE
  p.armL.rotation.x = 0
  p.armR.rotation.x = 0
}

/** Balancement de marche (swing = 0 : immobile). */
export function poseWalk(p: CharacterParts, swing: number) {
  p.legL.rotation.x = swing
  p.legR.rotation.x = -swing
  p.armL.rotation.x = -swing
  p.armR.rotation.x = swing
}

/** PNJ assis à un poste, tourné vers son écran. */
export function seatNPC(b: Builder, x: number, z: number, rotY: number, color: string): Character {
  const n = createCharacter(b, color)
  n.root.position.set(x, SEATED_Y, z)
  n.root.rotation.y = rotY
  n.parts.legL.rotation.x = SEATED_LEG_ANGLE
  n.parts.legR.rotation.x = SEATED_LEG_ANGLE
  return n
}
