import { TransformNode, type Mesh } from '@/game/babylon'
import type { Rng } from '@/logic/random'
import { keepSeparate, type Builder, type Vec3 } from '../world/builder'
import { SEAT_TOP } from '../world/furniture'

/** Apparence d'un personnage. */
export interface CharacterLook {
  shirt: string
  pants: string
  skin: string
  hair: string
}

/** Articulations animables. */
export interface Joints {
  neck: TransformNode
  shoulderL: TransformNode
  shoulderR: TransformNode
  elbowL: TransformNode
  elbowR: TransformNode
  hipL: TransformNode
  hipR: TransformNode
  kneeL: TransformNode
  kneeR: TransformNode
}

export interface Character {
  root: TransformNode
  joints: Joints
  /** Meshes du haut (couleur de rôle). */
  shirt: Mesh[]
}

const SKINS = ['#f1c9a8', '#e0ac82', '#c68b5e', '#9a6440', '#6b4430']
const HAIRS = ['#2b1d14', '#4a3426', '#7a5a3a', '#b8925a', '#161616', '#8d8d8d']
const PANTS = ['#2f3542', '#3b3f46', '#4b5363', '#5a4a3a']

const HIP_Y = 0.9
const THIGH = 0.44
const SHIN = 0.44
const UPPER_ARM = 0.3

/** Apparence variée tirée au hasard (reproductible avec une graine). */
export function randomLook(rng: Rng, shirt: string): CharacterLook {
  const pick = <T>(a: readonly T[]) => a[Math.floor(rng() * a.length)]!
  return { shirt, pants: pick(PANTS), skin: pick(SKINS), hair: pick(HAIRS) }
}

/** Personnage articulé (≈ 1,80 m), face à +z, pieds à y = 0. */
export function createCharacter(b: Builder, look: CharacterLook): Character {
  const root = new TransformNode('char', b.scene)
  const shirt = b.mat(look.shirt, { specular: 0.04 })
  const skin = b.mat(look.skin, { specular: 0.12, gloss: 16 })
  const pants = b.mat(look.pants, { specular: 0.04 })
  const shoes = b.mat('#222428', { specular: 0.3 })
  const joint = (name: string, parent: TransformNode, pos: Vec3) => {
    const j = new TransformNode(name, b.scene)
    j.parent = parent
    j.position.set(pos[0], pos[1], pos[2])
    return j
  }
  const shirtMeshes: Mesh[] = []

  // Tronc
  b.box('pelvis', [0.32, 0.16, 0.2], [0, HIP_Y + 0.04, 0], pants, root)
  const torso = b.capsule('torso', 0.17, 0.6, [0, 1.27, 0], shirt, root)
  torso.scaling.z = 0.62
  shirtMeshes.push(torso)

  // Tête
  const neck = joint('neck', root, [0, 1.56, 0])
  b.cyl('neckm', { h: 0.1, d: 0.09, t: 10 }, [0, 0.03, 0], skin, neck)
  const head = b.sphere('head', 0.23, [0, 0.16, 0.005], skin, neck, 12)
  head.scaling.set(0.95, 1.12, 1.02)
  const hair = b.sphere('hair', 0.245, [0, 0.21, -0.02], look.hair, neck, 12)
  hair.scaling.set(1.0, 0.82, 1.06)
  for (const s of [-1, 1]) b.sphere('eye', 0.024, [s * 0.045, 0.165, 0.112], '#26221f', neck, 6)
  b.box('nose', [0.025, 0.04, 0.03], [0, 0.135, 0.125], skin, neck)

  // Bras (épaule → coude → main)
  const arm = (side: number) => {
    const shoulder = joint('shoulder', root, [side * 0.22, 1.49, 0])
    shirtMeshes.push(b.capsule('upperarm', 0.055, UPPER_ARM + 0.04, [0, -UPPER_ARM / 2, 0], shirt, shoulder))
    const elbow = joint('elbow', shoulder, [0, -UPPER_ARM, 0])
    shirtMeshes.push(b.capsule('forearm', 0.048, 0.3, [0, -0.13, 0], shirt, elbow))
    b.sphere('hand', 0.085, [0, -0.3, 0], skin, elbow, 8)
    return { shoulder, elbow }
  }
  const L = arm(-1)
  const R = arm(1)

  // Jambes (hanche → genou → pied)
  const leg = (side: number) => {
    const hip = joint('hip', root, [side * 0.095, HIP_Y, 0])
    b.capsule('thigh', 0.075, THIGH + 0.06, [0, -THIGH / 2, 0], pants, hip)
    const knee = joint('knee', hip, [0, -THIGH, 0])
    b.capsule('shin', 0.058, SHIN + 0.04, [0, -SHIN / 2, 0], pants, knee)
    b.box('shoe', [0.1, 0.07, 0.25], [0, -SHIN - 0.01, 0.05], shoes, knee)
    return { hip, knee }
  }
  const LL = leg(-1)
  const RL = leg(1)

  for (const m of root.getChildMeshes()) keepSeparate(m)
  return {
    root,
    shirt: shirtMeshes,
    joints: {
      neck,
      shoulderL: L.shoulder, shoulderR: R.shoulder, elbowL: L.elbow, elbowR: R.elbow,
      hipL: LL.hip, hipR: RL.hip, kneeL: LL.knee, kneeR: RL.knee,
    },
  }
}

export function setShirtColor(b: Builder, c: Character, color: string) {
  const m = b.mat(color, { specular: 0.04 })
  for (const mesh of c.shirt) mesh.material = m
}

/** Assis sur un fauteuil en (x, z), tourné vers `rotY`, mains sur le clavier. */
export function sitCharacter(c: Character, x: number, z: number, rotY: number, seatTop = SEAT_TOP) {
  // Bassin un peu en arrière du centre de l'assise, cuisses à l'horizontale.
  const back = -0.05
  c.root.position.set(x + Math.sin(rotY) * back, seatTop + 0.075 - HIP_Y, z + Math.cos(rotY) * back)
  c.root.rotation.y = rotY
  const j = c.joints
  j.hipL.rotation.x = j.hipR.rotation.x = -Math.PI / 2
  j.kneeL.rotation.x = j.kneeR.rotation.x = Math.PI / 2
  j.shoulderL.rotation.x = j.shoulderR.rotation.x = -0.55
  j.elbowL.rotation.x = j.elbowR.rotation.x = -1.0
}

/** Petits mouvements d'un PNJ assis : tête qui bouge, frappe au clavier par moments. */
export function animateSeated(c: Character, t: number, seed: number) {
  const j = c.joints
  j.neck.rotation.y = Math.sin(t * 0.35 + seed) * 0.22
  j.neck.rotation.x = 0.12 + Math.sin(t * 0.23 + seed * 2) * 0.05
  const typing = Math.sin(t * 0.6 + seed) > 0 ? 1 : 0
  j.elbowL.rotation.x = -1.0 + Math.sin(t * 15 + seed) * 0.035 * typing
  j.elbowR.rotation.x = -1.0 + Math.sin(t * 13 + seed + 1) * 0.035 * typing
}

/** Cycle de marche (phase en radians, amount 0 = immobile). */
export function poseWalk(c: Character, phase: number, amount: number) {
  const j = c.joints
  const s = Math.sin(phase) * 0.5 * amount
  j.hipL.rotation.x = s
  j.hipR.rotation.x = -s
  j.kneeL.rotation.x = Math.max(0, -Math.sin(phase)) * 0.7 * amount
  j.kneeR.rotation.x = Math.max(0, Math.sin(phase)) * 0.7 * amount
  j.shoulderL.rotation.x = -s * 0.8
  j.shoulderR.rotation.x = s * 0.8
  j.elbowL.rotation.x = j.elbowR.rotation.x = -0.25 * amount
}
