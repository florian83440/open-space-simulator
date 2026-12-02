import {
  Color3,
  CreateBox,
  CreateCapsule,
  CreateCylinder,
  CreateGround,
  CreateSphere,
  StandardMaterial,
  type AbstractMesh,
  type Material,
  type Mesh,
  type Scene,
  type TransformNode,
} from '@/game/babylon'

/** Couleurs de base du décor. */
export const COL = {
  wall: '#e7e3db', wall2: '#d5dbe0', baseboard: '#5a5f66',
  metal: '#3a3f45', alu: '#a3abb4', screenBezel: '#16191d', screenOn: '#2f7fd0',
  chairFabric: '#2f3742', glass: '#bfe0ff', meetTable: '#6b4f33', plant: '#3f8f5a', plant2: '#57a86d',
  pot: '#d8d4cc', soil: '#4a3424', serverRack: '#1d2229', led: '#59e38a', ledOff: '#1f3a28',
} as const

export type Vec3 = readonly [number, number, number]
/** Une couleur hex ou un matériau déjà construit. */
export type Paint = string | Material

export interface MatOptions {
  alpha?: number
  /** Part auto-éclairée (0 = mat, 1 = lumineux : écrans, dalles, ciel). */
  emissive?: number
  /** Intensité du reflet spéculaire (0 – 1). */
  specular?: number
  /** Netteté du reflet (plus haut = plus brillant). */
  gloss?: number
}

/** Le mesh ne projette pas d'ombre (sol, plafond, vitres, éléments lumineux). */
export function noShadow<T extends AbstractMesh>(m: T): T {
  m.metadata = { ...(m.metadata ?? {}), noShadow: true }
  return m
}

/** Le mesh doit rester indépendant (animé) : pas de fusion statique. */
export function keepSeparate<T extends AbstractMesh>(m: T): T {
  m.metadata = { ...(m.metadata ?? {}), keep: true }
  return m
}

/**
 * Outils de construction liés à une scène : matériaux mis en cache, primitives non
 * « pickables ». Tout le décor est fait de primitives (pas d'assets externes).
 */
export class Builder {
  private readonly cache = new Map<string, Material>()

  constructor(readonly scene: Scene) {}

  /** Matériau mis en cache sous `key`, créé à la demande. */
  cached(key: string, make: () => Material): Material {
    let m = this.cache.get(key)
    if (!m) {
      m = make()
      this.cache.set(key, m)
    }
    return m
  }

  mat(hex: string, o: MatOptions = {}): Material {
    const key = `${hex}|${o.alpha ?? 1}|${o.emissive ?? 0}|${o.specular ?? 0.08}|${o.gloss ?? 32}`
    return this.cached(key, () => {
      const m = new StandardMaterial('m' + key, this.scene)
      const c = Color3.FromHexString(hex)
      m.diffuseColor = c
      const s = o.specular ?? 0.08
      m.specularColor = new Color3(s, s, s)
      m.specularPower = o.gloss ?? 32
      m.emissiveColor = c.scale(o.emissive ?? 0)
      if (o.alpha != null) m.alpha = o.alpha
      return m
    })
  }

  paint(p: Paint): Material {
    return typeof p === 'string' ? this.mat(p) : p
  }

  private finish<T extends Mesh>(m: T, pos?: Vec3, paint?: Paint, parent?: TransformNode | null): T {
    if (pos) m.position.set(pos[0], pos[1], pos[2])
    if (paint) m.material = this.paint(paint)
    if (parent) m.parent = parent
    m.isPickable = false
    return m
  }

  box(name: string, size: Vec3, pos?: Vec3, paint?: Paint, parent?: TransformNode | null): Mesh {
    const m = CreateBox(name, { width: size[0], height: size[1], depth: size[2] }, this.scene)
    return this.finish(m, pos, paint, parent)
  }

  /** Boîte qui bloque le joueur. */
  solid(name: string, size: Vec3, pos?: Vec3, paint?: Paint, parent?: TransformNode | null): Mesh {
    const m = this.box(name, size, pos, paint, parent)
    m.checkCollisions = true
    return m
  }

  /** Cylindre vertical (dTop/dBottom pour un tronc de cône). */
  cyl(
    name: string,
    o: { h: number; d?: number; dTop?: number; dBottom?: number; t?: number },
    pos?: Vec3,
    paint?: Paint,
    parent?: TransformNode | null,
  ): Mesh {
    const m = CreateCylinder(
      name,
      { height: o.h, diameter: o.d, diameterTop: o.dTop ?? o.d, diameterBottom: o.dBottom ?? o.d, tessellation: o.t ?? 16 },
      this.scene,
    )
    return this.finish(m, pos, paint, parent)
  }

  sphere(name: string, d: number, pos?: Vec3, paint?: Paint, parent?: TransformNode | null, segments = 10): Mesh {
    return this.finish(CreateSphere(name, { diameter: d, segments }, this.scene), pos, paint, parent)
  }

  capsule(name: string, radius: number, height: number, pos?: Vec3, paint?: Paint, parent?: TransformNode | null): Mesh {
    const m = CreateCapsule(name, { radius, height, tessellation: 12, subdivisions: 1, capSubdivisions: 4 }, this.scene)
    return this.finish(m, pos, paint, parent)
  }

  ground(name: string, width: number, depth: number, paint: Paint): Mesh {
    return this.finish(CreateGround(name, { width, height: depth }, this.scene), undefined, paint)
  }
}
