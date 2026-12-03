import { Color3, CreateBox, CreatePlane, DynamicTexture, StandardMaterial, TransformNode, Vector4 } from '@/game/babylon'
import { seededRng, type Rng } from '@/logic/random'
import { keepSeparate, noShadow, type Builder } from './builder'
import { OFFICE } from './office'
import { texturedMat } from './textures'

// Vue extérieure : l'open space est au 7ᵉ étage. En contrebas, la rue (routes, trottoirs, arbres,
// voitures dont quelques-unes roulent), des immeubles en volume aux façades procédurales, notre
// propre façade sous les vitres, puis la ville lointaine dans la brume. Tout est statique et fusionné
// (sauf les voitures qui roulent) et ne projette pas d'ombre.

/** Niveau de la rue par rapport au sol de l'étage. */
export const STREET_Y = -22
const W = OFFICE.width
const D = OFFICE.depth

/** Une « tuile » de façade couvre 4 travées × 4 étages. */
const TILE_W = 12
const TILE_H = 14

type FacadeStyle = 'verre' | 'brique' | 'beton'

function drawFacade(ctx: CanvasRenderingContext2D, s: number, style: FacadeStyle, rng: Rng) {
  const cell = s / 4
  if (style === 'verre') {
    ctx.fillStyle = '#3f4a55'
    ctx.fillRect(0, 0, s, s)
    for (let f = 0; f < 4; f++)
      for (let b = 0; b < 4; b++) {
        const x = b * cell + 3
        const y = f * cell + cell * 0.16
        const w = cell - 6
        const h = cell * 0.8
        const g = ctx.createLinearGradient(0, y, 0, y + h)
        const t = rng() * 20
        g.addColorStop(0, `rgb(${150 + t},${178 + t},${200 + t})`)
        g.addColorStop(1, `rgb(${58 + t},${78 + t},${96 + t})`)
        ctx.fillStyle = g
        ctx.fillRect(x, y, w, h)
        if (rng() < 0.18) {
          ctx.fillStyle = 'rgba(255,236,190,0.35)'
          ctx.fillRect(x + 4, y + h * 0.45, w - 8, h * 0.5)
        }
        ctx.fillStyle = '#56616c'
        ctx.fillRect(x + w / 2 - 1.5, y, 3, h)
      }
  } else if (style === 'brique') {
    ctx.fillStyle = '#9c5a43'
    ctx.fillRect(0, 0, s, s)
    ctx.fillStyle = 'rgba(60,30,20,0.25)'
    for (let y = 0; y < s; y += 6) ctx.fillRect(0, y, s, 1)
    for (let f = 0; f < 4; f++)
      for (let b = 0; b < 8; b++) {
        const x = b * (cell / 2) + cell * 0.12
        const y = f * cell + cell * 0.25
        const w = cell * 0.26
        const h = cell * 0.52
        ctx.fillStyle = '#efe9df'
        ctx.fillRect(x - 3, y - 3, w + 6, h + 6)
        ctx.fillStyle = rng() < 0.15 ? '#c9b48a' : '#4d5a66'
        ctx.fillRect(x, y, w, h)
        ctx.fillStyle = '#efe9df'
        ctx.fillRect(x, y + h / 2 - 1, w, 2)
      }
  } else {
    ctx.fillStyle = '#d6d2ca'
    ctx.fillRect(0, 0, s, s)
    for (let f = 0; f < 4; f++) {
      const y = f * cell + cell * 0.3
      const h = cell * 0.42
      ctx.fillStyle = '#566a7b'
      ctx.fillRect(0, y, s, h)
      ctx.fillStyle = 'rgba(200,220,235,0.35)'
      ctx.fillRect(0, y, s, h * 0.35)
      ctx.fillStyle = '#c3bfb6'
      for (let x = 0; x < s; x += cell / 3) ctx.fillRect(x, y, 3, h)
    }
  }
}

function facadeMat(b: Builder, style: FacadeStyle) {
  return b.cached(`facade:${style}`, () => {
    const size = 512
    const dt = new DynamicTexture(`facade-${style}`, { width: size, height: size }, b.scene, true)
    drawFacade(dt.getContext() as unknown as CanvasRenderingContext2D, size, style, seededRng(style.length * 131))
    dt.update()
    dt.anisotropicFilteringLevel = 8
    const m = new StandardMaterial(`facade-${style}`, b.scene)
    m.diffuseTexture = dt
    m.specularColor = new Color3(style === 'verre' ? 0.35 : 0.04, style === 'verre' ? 0.35 : 0.04, style === 'verre' ? 0.35 : 0.04)
    m.specularPower = 64
    m.emissiveColor = new Color3(0.18, 0.18, 0.18) // la ville reste lisible côté ombre
    return m
  })
}

/** Immeuble : boîte à façades répétées selon sa taille, toit plat avec acrotère et édicules. */
function building(b: Builder, rng: Rng, x: number, z: number, w: number, d: number, h: number, style: FacadeStyle) {
  const uw = w / TILE_W
  const ud = d / TILE_W
  const uh = h / TILE_H
  const faceUV = [
    new Vector4(0, 0, uw, uh),
    new Vector4(0, 0, uw, uh),
    new Vector4(0, 0, ud, uh),
    new Vector4(0, 0, ud, uh),
    new Vector4(0, 0, 0.01, 0.01),
    new Vector4(0, 0, 0.01, 0.01),
  ]
  const m = CreateBox('bldg', { width: w, height: h, depth: d, faceUV, wrap: true }, b.scene)
  m.position.set(x, STREET_Y + h / 2, z)
  m.material = facadeMat(b, style)
  m.isPickable = false
  noShadow(m)
  const roof = noShadow(b.box('roof', [w + 0.3, 0.6, d + 0.3], [x, STREET_Y + h + 0.3, z], '#7d8286'))
  roof.isPickable = false
  // Locaux techniques et climatiseurs sur le toit
  for (let i = 0; i < 1 + Math.floor(rng() * 3); i++)
    noShadow(b.box('roofbox', [2 + rng() * 4, 1.5 + rng() * 2, 2 + rng() * 3], [x + (rng() - 0.5) * w * 0.6, STREET_Y + h + 1.2, z + (rng() - 0.5) * d * 0.6], '#a7acb0'))
}

function tree(b: Builder, rng: Rng, x: number, z: number) {
  const s = 0.8 + rng() * 0.5
  noShadow(b.cyl('trunk', { h: 3 * s, d: 0.3 * s, t: 6 }, [x, STREET_Y + 1.5 * s, z], '#5b4636'))
  const leaf = rng() < 0.5 ? '#4f7d3a' : '#5f8f45'
  noShadow(b.sphere('crown', 3.6 * s, [x, STREET_Y + 3.9 * s, z], leaf, null, 6))
  noShadow(b.sphere('crown', 2.6 * s, [x + 0.8 * s, STREET_Y + 4.8 * s, z - 0.4 * s], leaf, null, 6))
}

const CAR_COLORS = ['#d9dde1', '#2b2f36', '#8f1d1d', '#1c3f75', '#7c8288', '#e8e4da']

function car(b: Builder, rng: Rng, parent: TransformNode | null, x = 0, z = 0, rotY = 0) {
  const color = CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)]!
  const root = new TransformNode('car', b.scene)
  root.parent = parent
  root.position.set(x, STREET_Y, z)
  root.rotation.y = rotY
  noShadow(b.box('carbody', [1.8, 0.75, 4.3], [0, 0.55, 0], b.mat(color, { specular: 0.6, gloss: 80 }), root))
  noShadow(b.box('carcab', [1.6, 0.6, 2.2], [0, 1.2, -0.2], '#2a3440', root))
  return root
}

/** Voiture qui circule en boucle sur une voie droite. */
interface Driver {
  node: TransformNode
  axis: 'x' | 'z'
  dir: 1 | -1
  lane: number
  from: number
  to: number
  speed: number
  t: number
}

export interface Exterior {
  animate(dt: number): void
}

export function buildExterior(b: Builder): Exterior {
  const rng = seededRng(2027)
  const scene = b.scene

  // Brume : la ville s'efface au loin (l'intérieur, à moins de 60 m, n'est pas touché).
  scene.fogMode = 3 // linéaire
  scene.fogColor = new Color3(0.8, 0.86, 0.91)
  scene.fogStart = 90
  scene.fogEnd = 760

  // Notre immeuble sous l'étage (façade vitrée) et le nez de dalle juste derrière les vitres.
  const own = CreateBox('ownfacade', {
    width: W + 0.6, height: -STREET_Y - 0.4, depth: D + 0.6, wrap: true,
    faceUV: [0, 1, 2, 3].map((i) => new Vector4(0, 0, (i < 2 ? W : D) / TILE_W, -STREET_Y / TILE_H)).concat([new Vector4(0, 0, 0.01, 0.01), new Vector4(0, 0, 0.01, 0.01)]),
  }, scene)
  own.position.set(0, STREET_Y / 2 - 0.2, 0)
  own.material = facadeMat(b, 'verre')
  own.isPickable = false
  noShadow(own)
  const slab = '#c9c6bf'
  noShadow(b.box('slabS', [W + 0.9, 0.45, 0.5], [0, -0.2, -D / 2 - 0.27], slab))
  noShadow(b.box('slabW', [0.5, 0.45, D + 0.9], [-W / 2 - 0.27, -0.2, 0], slab))
  // Brise-soleil horizontal au-dessus des vitres
  noShadow(b.box('louvreS', [W + 0.9, 0.08, 0.9], [0, OFFICE.height + 0.15, -D / 2 - 0.45], '#8d949b'))
  noShadow(b.box('louvreW', [0.9, 0.08, D + 0.9], [-W / 2 - 0.45, OFFICE.height + 0.15, 0], '#8d949b'))

  // Sol de la ville, routes et trottoirs.
  const ground = noShadow(b.ground('cityground', 1600, 1600, '#8d9088'))
  ground.position.y = STREET_Y - 0.05
  const ROADS_X = [-27, -97, -167, -237, 47, 117]
  const ROADS_Z = [-27, -97, -167, -237, 47]
  const asphalt = b.mat('#4a4d52', { specular: 0.02 })
  const walk = b.mat('#b9b6ae', { specular: 0.02 })
  for (const x of ROADS_X) {
    noShadow(b.box('sidewalk', [16, 0.12, 560], [x, STREET_Y + 0.02, -95], walk))
    noShadow(b.box('road', [10, 0.14, 560], [x, STREET_Y + 0.04, -95], asphalt))
  }
  for (const z of ROADS_Z) {
    noShadow(b.box('sidewalk', [560, 0.12, 16], [-60, STREET_Y + 0.025, z], walk))
    noShadow(b.box('road', [560, 0.14, 10], [-60, STREET_Y + 0.045, z], asphalt))
  }
  // Marquages au sol près de notre immeuble (pointillés, passages piétons)
  const paint = b.mat('#e8e6df', { emissive: 0.2 })
  for (let t = -90; t < 60; t += 6) {
    noShadow(b.box('dash', [0.15, 0.02, 3], [-27, STREET_Y + 0.12, t], paint))
    noShadow(b.box('dash', [3, 0.02, 0.15], [t, STREET_Y + 0.13, -27], paint))
  }
  for (let k = -4; k <= 4; k++) {
    noShadow(b.box('zebra', [0.5, 0.02, 8], [-34 + k, STREET_Y + 0.14, -27], paint))
    noShadow(b.box('zebra', [8, 0.02, 0.5], [-27, STREET_Y + 0.14, -34 + k], paint))
  }
  // Parvis de notre immeuble
  noShadow(b.box('plaza', [W + 10, 0.1, D + 10], [0, STREET_Y + 0.03, 0], '#c4c0b6'))
  for (let x = -18; x <= 18; x += 6) tree(b, rng, x, -19.5)
  for (let z = -12; z <= 12; z += 6) tree(b, rng, -24.5, z)
  // Arbres d'alignement de l'autre côté des routes
  for (let x = -90; x <= 40; x += 9) tree(b, rng, x + rng() * 2, -34.5)
  for (let z = -90; z <= 40; z += 9) tree(b, rng, -34.5, z + rng() * 2)
  // Voitures garées le long des trottoirs
  for (let x = -80; x <= 40; x += 7 + rng() * 6) if (rng() < 0.6) car(b, rng, null, x, -23.6, Math.PI / 2)
  for (let z = -80; z <= 40; z += 7 + rng() * 6) if (rng() < 0.6) car(b, rng, null, -30.4, z, 0)

  // Îlots d'immeubles entre les routes (sauf le nôtre). Plus loin = plus haut (silhouette de ville).
  const styles: FacadeStyle[] = ['verre', 'beton', 'brique']
  const xs = [-237, -167, -97, -27, 47, 117]
  const zs = [-237, -167, -97, -27, 47]
  for (let i = 0; i + 1 < xs.length; i++)
    for (let j = 0; j + 1 < zs.length; j++) {
      const x0 = xs[i]! + 8
      const x1 = xs[i + 1]! - 8
      const z0 = zs[j]! + 8
      const z1 = zs[j + 1]! - 8
      if (x0 < 0 && x1 > 0 && z0 < 0 && z1 > 0) continue // notre îlot
      const cx = (x0 + x1) / 2
      const cz = (z0 + z1) / 2
      const far = Math.hypot(cx, cz)
      if (rng() < 0.12) {
        // Square arboré
        noShadow(b.box('park', [x1 - x0, 0.1, z1 - z0], [cx, STREET_Y + 0.03, cz], '#6b8f4e'))
        for (let k = 0; k < 10; k++) tree(b, rng, x0 + 4 + rng() * (x1 - x0 - 8), z0 + 4 + rng() * (z1 - z0 - 8))
        continue
      }
      // 2 × 2 parcelles par îlot, chacune avec son immeuble
      for (let px = 0; px < 2; px++)
        for (let pz = 0; pz < 2; pz++) {
          if (rng() < 0.15) continue
          const bx0 = x0 + (px * (x1 - x0)) / 2
          const bz0 = z0 + (pz * (z1 - z0)) / 2
          const w = ((x1 - x0) / 2) * (0.7 + rng() * 0.25)
          const d = ((z1 - z0) / 2) * (0.7 + rng() * 0.25)
          const h = 12 + rng() * (far < 120 ? 30 : 70) + (far > 180 ? 20 : 0)
          building(b, rng, bx0 + (x1 - x0) / 4, bz0 + (z1 - z0) / 4, w, d, Math.round(h / 3.5) * 3.5, styles[Math.floor(rng() * 3)]!)
        }
    }

  // Ville lointaine (décor plat, derrière la brume).
  const city = texturedMat(b, 'skyline', { unlit: true })
  city.fogEnabled = false
  const view = (x: number, z: number, rotY: number) => {
    const p = noShadow(CreatePlane('city', { width: 1500, height: 320 }, scene))
    p.material = city
    // La base des immeubles les plus proches (82 % de la texture) au niveau de la rue.
    p.position.set(x, STREET_Y + 0.82 * 320 - 160, z)
    p.rotation.y = rotY
    p.isPickable = false
  }
  view(0, -640, Math.PI)
  view(-640, 0, -Math.PI / 2)

  // Circulation : quelques voitures qui roulent sur les deux rues au pied de l'immeuble.
  const drivers: Driver[] = []
  for (let k = 0; k < 8; k++) {
    const axis: 'x' | 'z' = k % 2 ? 'x' : 'z'
    const dir: 1 | -1 = k % 4 < 2 ? 1 : -1
    const node = car(b, rng, null)
    for (const m of node.getChildMeshes()) keepSeparate(m)
    drivers.push({ node, axis, dir, lane: -27 + dir * 2.3, from: -200, to: 60, speed: 8 + rng() * 5, t: rng() })
  }
  const place = (d: Driver) => {
    const along = d.dir === 1 ? d.from + (d.to - d.from) * d.t : d.to - (d.to - d.from) * d.t
    if (d.axis === 'x') {
      d.node.position.set(along, STREET_Y + 0.08, d.lane)
      d.node.rotation.y = d.dir === 1 ? Math.PI / 2 : -Math.PI / 2
    } else {
      d.node.position.set(d.lane, STREET_Y + 0.08, along)
      d.node.rotation.y = d.dir === 1 ? 0 : Math.PI
    }
  }
  drivers.forEach(place)

  return {
    animate(dt: number) {
      for (const d of drivers) {
        d.t = (d.t + (d.speed * dt) / (d.to - d.from)) % 1
        place(d)
      }
    },
  }
}

