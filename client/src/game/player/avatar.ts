import { Color3, CreateLathe, Mesh, TransformNode, Vector3, type Material } from '@/game/babylon'
import type { Rng } from '@/logic/random'
import { keepSeparate, type Builder, type Vec3 } from '../world/builder'
import { SEAT_TOP } from '../world/furniture'
import { texturedMat } from '../world/textures'

export type Outfit = 'tshirt' | 'chemise' | 'pull' | 'veste'
export type HairStyle = 'court' | 'rase' | 'long' | 'chignon' | 'boucles'

/** Apparence d'un personnage (champs facultatifs tirés par `randomLook`, sinon valeurs sobres). */
export interface CharacterLook {
  /** Couleur du haut (couleur du rôle ou du collègue). */
  shirt: string
  pants: string
  skin: string
  hair: string
  outfit?: Outfit
  hairStyle?: HairStyle
  /** Veste (tenue « veste ») : couleur du tissu. */
  jacket?: string
  shoes?: string
  eyes?: string
  beard?: boolean
  glasses?: boolean
  /** Carrure : largeur des épaules (≈ 0,92 à 1,08). */
  build?: number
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
  /** Meshes du corps (on vise le personnage par eux pour lui parler). */
  shirt: Mesh[]
}

const SKINS = ['#f3d2b8', '#e8b994', '#d19a6e', '#a8704a', '#7a4d32', '#5a3a26']
const HAIRS = ['#2b1d14', '#4a3426', '#6e4f33', '#a8834f', '#161616', '#8f8f8f', '#7a3b22']
const PANTS = ['#2f3542', '#3b3f46', '#46505f', '#45382c', '#24364f', '#4a4f58']
const JACKETS = ['#2f3640', '#3d4a5c', '#5b5f66', '#7d705c', '#26303d']
const SHOES = ['#1f2023', '#3a2a1f', '#5a4632', '#2e3238', '#e9e9e6']
const EYES = ['#3b2a1e', '#5a3d24', '#2f4b6b', '#4b6146', '#1d1d1d']
const OUTFITS: Outfit[] = ['tshirt', 'chemise', 'chemise', 'pull', 'veste']
const HAIR_STYLES: HairStyle[] = ['court', 'court', 'rase', 'long', 'long', 'chignon', 'boucles']

const HIP_Y = 0.9
const THIGH = 0.44
const SHIN = 0.44
const UPPER_ARM = 0.3
const FOREARM = 0.27

/** Apparence variée tirée au hasard (reproductible avec une graine). */
export function randomLook(rng: Rng, shirt: string): CharacterLook {
  const pick = <T>(a: readonly T[]) => a[Math.floor(rng() * a.length)]!
  const hairStyle = pick(HAIR_STYLES)
  return {
    shirt,
    pants: pick(PANTS),
    skin: pick(SKINS),
    hair: pick(HAIRS),
    outfit: pick(OUTFITS),
    hairStyle,
    jacket: pick(JACKETS),
    shoes: pick(SHOES),
    eyes: pick(EYES),
    beard: (hairStyle === 'court' || hairStyle === 'rase') && rng() < 0.4,
    glasses: rng() < 0.3,
    build: 0.92 + rng() * 0.16,
  }
}

/** Couleur portée en vêtement : légèrement désaturée et assombrie (tissu, pas un aplat vif). */
function cloth(hex: string, amount = 0.22, dark = 0.9): string {
  const c = Color3.FromHexString(hex)
  const g = (c.r + c.g + c.b) / 3
  const mix = (v: number) => (v + (g - v) * amount) * dark
  return new Color3(mix(c.r), mix(c.g), mix(c.b)).toHexString()
}
function shade(hex: string, k: number): string {
  const c = Color3.FromHexString(hex)
  return new Color3(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k)).toHexString()
}

/** Corps de révolution (profil rayon / hauteur), aplati en profondeur. */
function lathe(b: Builder, name: string, profile: [number, number][], scale: Vec3, pos: Vec3, mat: Material, parent: TransformNode) {
  const m = CreateLathe(name, { shape: profile.map(([r, y]) => new Vector3(r, y, 0)), tessellation: 20, cap: Mesh.CAP_ALL }, b.scene)
  m.scaling.set(scale[0], scale[1], scale[2])
  m.position.set(pos[0], pos[1], pos[2])
  m.material = mat
  m.parent = parent
  m.isPickable = false
  return m
}

/** Calotte sphérique (cheveux, barbe) du pôle jusqu'à l'angle edge (radians), pôle penché de tilt autour de x (négatif : vers la nuque). */
function cap(b: Builder, name: string, radius: number, edge: number, scale: Vec3, pos: Vec3, tilt: number, mat: Material, parent: TransformNode) {
  const shape: Vector3[] = []
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * edge
    shape.push(new Vector3(Math.max(0.0005, radius * Math.sin(a)), radius * Math.cos(a), 0))
  }
  const m = CreateLathe(name, { shape, tessellation: 22, sideOrientation: Mesh.DOUBLESIDE }, b.scene)
  m.scaling.set(scale[0], scale[1], scale[2])
  m.position.set(pos[0], pos[1], pos[2])
  m.rotation.x = tilt
  m.material = mat
  m.parent = parent
  m.isPickable = false
  return m
}

/**
 * Regroupe, pour chaque articulation, ses pièces qui partagent un matériau en un seul mesh :
 * un personnage détaillé coûte ainsi une vingtaine d'appels de rendu au lieu d'une soixantaine.
 */
function mergeParts(nodes: TransformNode[]): Mesh[] {
  const out: Mesh[] = []
  for (const node of nodes) {
    const groups = new Map<Material, Mesh[]>()
    for (const m of node.getChildMeshes(true)) {
      if (!(m instanceof Mesh) || !m.material) continue
      const g = groups.get(m.material) ?? []
      g.push(m)
      groups.set(m.material, g)
    }
    for (const [mat, g] of groups) {
      // Détachées (repère local conservé) : la fusion cuit leur transformation dans le repère de l'articulation.
      for (const m of g) {
        m.parent = null
        m.computeWorldMatrix(true)
      }
      const merged = g.length > 1 ? Mesh.MergeMeshes(g, true, true)! : g[0]!
      merged.parent = node
      merged.material = mat
      merged.isPickable = false
      keepSeparate(merged)
      out.push(merged)
    }
  }
  return out
}

/** Personnage articulé (≈ 1,78 m), face à +z, pieds à y = 0. */
export function createCharacter(b: Builder, look: CharacterLook): Character {
  const outfit = look.outfit ?? 'chemise'
  const hairStyle = look.hairStyle ?? 'court'
  const build = look.build ?? 1
  const root = new TransformNode('char', b.scene)
  const fabric = (hex: string) => texturedMat(b, 'fabric', { tint: hex, uScale: 5, vScale: 5, specular: 0.03 })
  const top = fabric(cloth(look.shirt))
  const jacket = fabric(cloth(look.jacket ?? '#2f3640', 0, 1))
  const torsoMat = outfit === 'veste' ? jacket : top
  const sleeveMat = torsoMat
  const skin = b.mat(look.skin, { specular: 0.1, gloss: 12 })
  const lips = b.mat(shade(look.skin, 0.78), { specular: 0.15, gloss: 20 })
  const pants = fabric(look.pants)
  const shoes = b.mat(look.shoes ?? '#222428', { specular: 0.35, gloss: 48 })
  const sole = b.mat('#1a1a1a', { specular: 0.05 })
  const hair = b.mat(look.hair, { specular: 0.07, gloss: 10 })
  const belt = b.mat('#2a211b', { specular: 0.3, gloss: 40 })
  const metal = b.mat('#b9bcc0', { specular: 0.8, gloss: 80 })
  const joint = (name: string, parent: TransformNode, pos: Vec3) => {
    const j = new TransformNode(name, b.scene)
    j.parent = parent
    j.position.set(pos[0], pos[1], pos[2])
    return j
  }

  // ------------------------------------------------------------------ Tronc
  // Bassin (pantalon) puis buste galbé : taille, poitrine, épaules arrondies.
  lathe(b, 'pelvis', [[0.001, 0], [0.12, 0.005], [0.155, 0.05], [0.163, 0.12], [0.158, 0.17], [0.001, 0.17]], [1.02, 1, 0.68], [0, HIP_Y - 0.08, 0], pants, root)
  lathe(
    b, 'torso',
    [[0.001, 0], [0.152, 0], [0.148, 0.12], [0.158, 0.25], [0.178, 0.37], [0.184, 0.45], [0.172, 0.52], [0.13, 0.575], [0.06, 0.6], [0.001, 0.6]],
    [1.16 * build, 1, 0.6], [0, HIP_Y + 0.07, 0], torsoMat, root,
  )
  // Ceinture et boucle
  lathe(b, 'belt', [[0.001, 0], [0.16, 0], [0.16, 0.035], [0.001, 0.035]], [1.03, 1, 0.69], [0, HIP_Y + 0.055, 0], belt, root)
  b.box('buckle', [0.04, 0.03, 0.01], [0, HIP_Y + 0.072, 0.112], metal, root)

  if (outfit === 'chemise') {
    // Patte de boutonnage et col
    b.box('placket', [0.022, 0.46, 0.006], [0, HIP_Y + 0.33, 0.107], shade(cloth(look.shirt), 1.12), root)
    for (let i = 0; i < 5; i++) b.sphere('button', 0.011, [0, HIP_Y + 0.15 + i * 0.09, 0.111], '#f1f1ee', root, 6)
  } else if (outfit === 'pull') {
    // Bas côtelé et col rond, col de chemise blanc qui dépasse
    lathe(b, 'rib', [[0.001, 0], [0.156, 0], [0.156, 0.05], [0.001, 0.05]], [1.16 * build, 1, 0.62], [0, HIP_Y + 0.07, 0], fabric(shade(cloth(look.shirt), 0.82)), root)
  } else if (outfit === 'veste') {
    // Veste ouverte sur la chemise (couleur du rôle) : plastron en V
    b.box('shirtfront', [0.13, 0.36, 0.02], [0, HIP_Y + 0.42, 0.1], top, root)
    for (const s of [-1, 1]) {
      const lapel = b.box('lapel', [0.05, 0.26, 0.012], [s * 0.065, HIP_Y + 0.48, 0.108], fabric(shade(cloth(look.jacket ?? '#2f3640', 0, 1), 0.85)), root)
      lapel.rotation.z = s * 0.32
    }
    b.box('jacketbutton', [0.018, 0.018, 0.008], [0, HIP_Y + 0.25, 0.11], '#1b1b1b', root)
  }

  // ------------------------------------------------------------------ Tête
  const neck = joint('neck', root, [0, 1.56, 0])
  b.cyl('neckm', { h: 0.13, dTop: 0.088, dBottom: 0.105, t: 14 }, [0, 0.01, 0.005], skin, neck)
  // Col autour du cou
  if (outfit === 'chemise' || outfit === 'veste' || outfit === 'pull') {
    const collarMat = outfit === 'pull' ? b.mat('#f4f4f1', { specular: 0.05 }) : top
    for (const s of [-1, 1]) {
      const c = b.box('collar', [0.07, 0.045, 0.012], [s * 0.035, -0.02, 0.06], collarMat, neck)
      c.rotation.set(-0.35, -s * 0.5, s * 0.55)
    }
  }
  if (outfit === 'pull') lathe(b, 'crew', [[0.06, 0], [0.068, 0], [0.068, 0.03], [0.06, 0.03]], [1.15, 1, 0.95], [0, -0.06, 0.005], fabric(shade(cloth(look.shirt), 0.82)), neck)
  if (outfit === 'tshirt') lathe(b, 'crew', [[0.058, 0], [0.064, 0], [0.064, 0.02], [0.058, 0.02]], [1.1, 1, 0.95], [0, -0.055, 0.005], fabric(shade(cloth(look.shirt), 0.85)), neck)

  // Crâne en œuf : menton plus étroit que le haut de la tête
  lathe(b, 'head', [[0.001, 0], [0.045, 0.004], [0.07, 0.025], [0.087, 0.06], [0.099, 0.11], [0.104, 0.155], [0.1, 0.2], [0.086, 0.236], [0.055, 0.258], [0.001, 0.266]], [0.95, 1, 1.05], [0, 0.03, 0], skin, neck)
  for (const s of [-1, 1]) {
    const ear = b.sphere('ear', 0.05, [s * 0.098, 0.158, -0.005], skin, neck, 8)
    ear.scaling.set(0.35, 1, 0.7)
    // Yeux : blanc, iris, paupière
    const white = b.sphere('eyewhite', 0.025, [s * 0.038, 0.176, 0.095], '#f4f1ec', neck, 10)
    white.scaling.set(1, 0.75, 0.6)
    b.sphere('iris', 0.0175, [s * 0.038, 0.176, 0.102], look.eyes ?? '#3b2a1e', neck, 8)
    const lid = b.sphere('lid', 0.028, [s * 0.038, 0.187, 0.092], skin, neck, 10)
    lid.scaling.set(1, 0.38, 0.62)
    // Sourcils
    const brow = b.box('brow', [0.034, 0.007, 0.008], [s * 0.041, 0.203, 0.097], shade(look.hair, 0.85), neck)
    brow.rotation.z = -s * 0.1
  }
  const nose = b.sphere('nose', 0.03, [0, 0.15, 0.103], skin, neck, 10)
  nose.scaling.set(0.62, 1.15, 0.85)
  b.box('mouth', [0.032, 0.006, 0.006], [0, 0.113, 0.096], lips, neck)

  // Cheveux
  const deg = Math.PI / 180
  const hairCap = (radius: number, edge: number, tilt: number) => cap(b, 'hair', radius, edge * deg, [0.88, 0.97, 1.0], [0, 0.176, -0.004], tilt, hair, neck)
  if (hairStyle === 'rase') hairCap(0.128, 100, -0.55)
  else {
    hairCap(0.134, 106, -0.65)
    if (hairStyle === 'long') {
      const back = b.sphere('hairback', 0.22, [0, 0.07, -0.055], hair, neck, 12)
      back.scaling.set(1.0, 1.55, 0.55)
      for (const s of [-1, 1]) {
        const side = b.sphere('hairside', 0.08, [s * 0.088, 0.1, -0.015], hair, neck, 8)
        side.scaling.set(0.55, 2.0, 0.9)
      }
    } else if (hairStyle === 'chignon') {
      b.sphere('bun', 0.095, [0, 0.235, -0.105], hair, neck, 10)
    } else if (hairStyle === 'boucles') {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2
        b.sphere('curl', 0.085, [Math.sin(a) * 0.085, 0.215 + Math.cos(a * 2) * 0.012, Math.cos(a) * 0.075 - 0.025], hair, neck, 8)
      }
    }
  }
  if (look.beard) cap(b, 'beard', 0.113, 0.95, [0.93, 1.1, 1.02], [0, 0.15, 0.004], 2.5, b.mat(shade(look.hair, 0.95), { specular: 0.05 }), neck)
  if (look.glasses) {
    const frame = b.mat('#1d1f22', { specular: 0.5, gloss: 64 })
    for (const s of [-1, 1]) {
      b.box('rim', [0.04, 0.006, 0.006], [s * 0.039, 0.19, 0.112], frame, neck)
      b.box('rimlow', [0.036, 0.004, 0.005], [s * 0.039, 0.162, 0.11], frame, neck)
      b.box('rimside', [0.004, 0.03, 0.005], [s * 0.059, 0.176, 0.109], frame, neck)
      b.box('temple', [0.004, 0.006, 0.11], [s * 0.096, 0.188, 0.055], frame, neck)
    }
    b.box('bridge', [0.02, 0.005, 0.005], [0, 0.183, 0.114], frame, neck)
  }

  // ------------------------------------------------------------------ Bras (épaule → coude → main)
  const shortSleeves = outfit === 'tshirt'
  const arm = (side: number) => {
    const shoulder = joint('shoulder', root, [side * 0.215 * build, 1.49, 0])
    const delt = b.sphere('deltoid', 0.108, [side * -0.022, -0.025, 0], sleeveMat, shoulder, 12)
    delt.scaling.set(1, 0.9, 0.95)
    if (shortSleeves) {
      b.cyl('sleeve', { h: 0.15, dTop: 0.118, dBottom: 0.11, t: 14 }, [0, -0.07, 0], sleeveMat, shoulder)
      b.cyl('upperarm', { h: UPPER_ARM, dTop: 0.095, dBottom: 0.08, t: 12 }, [0, -UPPER_ARM / 2, 0], skin, shoulder)
    } else b.cyl('upperarm', { h: UPPER_ARM, dTop: 0.112, dBottom: 0.095, t: 14 }, [0, -UPPER_ARM / 2, 0], sleeveMat, shoulder)
    const elbow = joint('elbow', shoulder, [0, -UPPER_ARM, 0])
    const foreMat = shortSleeves ? skin : sleeveMat
    b.sphere('elbowm', shortSleeves ? 0.08 : 0.095, [0, 0, 0], foreMat, elbow, 10)
    b.cyl('forearm', { h: FOREARM, dTop: shortSleeves ? 0.078 : 0.09, dBottom: shortSleeves ? 0.06 : 0.074, t: 12 }, [0, -FOREARM / 2, 0], foreMat, elbow)
    if (!shortSleeves) b.cyl('cuff', { h: 0.035, d: 0.078, t: 12 }, [0, -FOREARM + 0.012, 0], outfit === 'veste' ? top : sleeveMat, elbow)
    // Main : paume, doigts serrés, pouce
    const palm = b.sphere('palm', 0.092, [0, -FOREARM - 0.045, 0], skin, elbow, 10)
    palm.scaling.set(0.7, 1.08, 1.05)
    const fingers = b.sphere('fingers', 0.078, [0, -FOREARM - 0.1, 0.004], skin, elbow, 10)
    fingers.scaling.set(0.6, 1.1, 1)
    const thumb = b.cyl('thumb', { h: 0.055, dTop: 0.02, dBottom: 0.026, t: 8 }, [side * -0.004, -FOREARM - 0.055, 0.04], skin, elbow)
    thumb.rotation.x = 0.5
    return { shoulder, elbow }
  }
  const L = arm(-1)
  const R = arm(1)

  // ------------------------------------------------------------------ Jambes (hanche → genou → pied)
  const leg = (side: number) => {
    const hip = joint('hip', root, [side * 0.088, HIP_Y, 0])
    b.cyl('thigh', { h: THIGH + 0.04, dTop: 0.16, dBottom: 0.112, t: 14 }, [0, -THIGH / 2, 0], pants, hip)
    const knee = joint('knee', hip, [0, -THIGH, 0])
    b.sphere('kneem', 0.115, [0, 0, 0.004], pants, knee, 10)
    b.cyl('shin', { h: SHIN - 0.02, dTop: 0.108, dBottom: 0.09, t: 12 }, [0, -SHIN / 2 + 0.01, 0], pants, knee)
    // Chaussure : semelle et empeigne arrondie
    b.box('sole', [0.098, 0.022, 0.27], [0, -SHIN - 0.035, 0.045], sole, knee)
    const upper = b.sphere('shoe', 0.1, [0, -SHIN - 0.005, 0.06], shoes, knee, 12)
    upper.scaling.set(0.95, 0.72, 2.55)
    return { hip, knee }
  }
  const LL = leg(-1)
  const RL = leg(1)

  const parts = mergeParts([root, neck, L.shoulder, R.shoulder, L.elbow, R.elbow, LL.hip, RL.hip, LL.knee, RL.knee])
  return {
    root,
    shirt: parts,
    joints: {
      neck,
      shoulderL: L.shoulder, shoulderR: R.shoulder, elbowL: L.elbow, elbowR: R.elbow,
      hipL: LL.hip, hipR: RL.hip, kneeL: LL.knee, kneeR: RL.knee,
    },
  }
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
  // Bras légèrement écartés du buste, avant-bras ramenés vers le clavier.
  j.shoulderL.rotation.z = -0.12
  j.shoulderR.rotation.z = 0.12
  j.elbowL.rotation.z = 0.18
  j.elbowR.rotation.z = -0.18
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
  // Bras le long du corps (pas écartés comme au clavier), légère flexion du coude.
  j.shoulderL.rotation.z = -0.06
  j.shoulderR.rotation.z = 0.06
  j.elbowL.rotation.z = j.elbowR.rotation.z = 0
  j.elbowL.rotation.x = j.elbowR.rotation.x = -0.25 * amount - 0.08
}
