import { Color3, CreateBox, CreateGround, StandardMaterial, type Mesh, type Scene, type TransformNode } from '@/game/babylon'

/** Palette low-poly (couleurs plates). */
export const COL = {
  floor: '#c7cfdb', carpet: '#8ea2c9', wall: '#eef1f6', wall2: '#d8dee8', desk: '#b9793f', deskTop: '#d9a86a',
  screen: '#1b2430', screenOn: '#3fb6ff', chair: '#334155', glass: '#9fd0ff', meetTable: '#6b4f33', plant: '#3fa36b',
  pot: '#7a5230', skin: '#e9b48a', pants: '#2a3345', serverRack: '#222a38', led: '#59e38a',
} as const

export type Vec3 = readonly [number, number, number]

export interface BoxOptions {
  width: number
  height: number
  depth: number
}

/**
 * Petits outils de construction liés à une scène : matériaux plats mis en cache, boîtes non
 * « pickables ». Tout le décor et les persos sont faits de boîtes.
 */
export class Builder {
  private readonly mats = new Map<string, StandardMaterial>()

  constructor(readonly scene: Scene) {}

  mat(hex: string, alpha?: number): StandardMaterial {
    const key = hex + (alpha ?? 1)
    let m = this.mats.get(key)
    if (m) return m
    m = new StandardMaterial('m' + key, this.scene)
    m.diffuseColor = Color3.FromHexString(hex)
    m.specularColor = new Color3(0.05, 0.05, 0.05)
    m.emissiveColor = Color3.FromHexString(hex).scale(0.12)
    if (alpha != null) m.alpha = alpha
    this.mats.set(key, m)
    return m
  }

  box(name: string, opts: BoxOptions, pos?: Vec3, hex?: string, parent?: TransformNode, alpha?: number): Mesh {
    const b = CreateBox(name, opts, this.scene)
    if (pos) b.position.set(pos[0], pos[1], pos[2])
    if (hex) b.material = this.mat(hex, alpha)
    if (parent) b.parent = parent
    b.isPickable = false
    return b
  }

  /** Boîte qui bloque le joueur et la caméra. */
  solid(name: string, opts: BoxOptions, pos?: Vec3, hex?: string, parent?: TransformNode, alpha?: number): Mesh {
    const b = this.box(name, opts, pos, hex, parent, alpha)
    b.checkCollisions = true
    return b
  }

  ground(name: string, width: number, height: number, hex: string): Mesh {
    const g = CreateGround(name, { width, height }, this.scene)
    g.material = this.mat(hex)
    g.isPickable = false
    return g
  }
}
