import { TransformNode } from '@/game/babylon'
import { COL, keepSeparate, noShadow, type Builder } from './builder'
import { STOCK_ROOM } from './layout'
import { OFFICE } from './office'
import { fitText, sign } from './signs'

// Local du stock informatique (support et admin), à côté de la salle serveurs : étagères métalliques avec postes, écrans, claviers
// et cartons. Visée sur une étagère + G → panneau du stock (stores/fieldwork.ts).

const H = OFFICE.height
const T = 0.1

/** Étagère métallique à 4 niveaux garnie de matériel (repère local : dos en +x, face en -x). */
function rack(b: Builder, x: number, z: number, rot: number, fill: 'pc' | 'ecran' | 'petit') {
  const p = new TransformNode('stockrack', b.scene)
  p.position.set(x, 0, z)
  p.rotation.y = rot
  const steel = b.mat('#8a9199', { specular: 0.3, gloss: 48 })
  const black = b.mat('#23262a', { specular: 0.2 })
  const carton = b.mat('#b08a5a', { specular: 0.05 })
  const L = 1.8
  for (const dz of [-L / 2, L / 2]) for (const dx of [-0.22, 0.22]) b.box('rackpost', [0.035, 2, 0.035], [dx, 1, dz], steel, p)
  for (let i = 0; i < 4; i++) b.solid('rackboard', [0.48, 0.025, L], [0, 0.12 + i * 0.6, 0], steel, p)
  for (let i = 0; i < 4; i++) {
    const y = 0.135 + i * 0.6
    for (let k = 0; k < 4; k++) {
      const zz = -L / 2 + 0.25 + k * 0.43
      if (fill === 'pc' && i < 3) b.box('stockpc', [0.4, 0.38, 0.18], [0, y + 0.19, zz], i === 2 && k > 1 ? carton : black, p)
      else if (fill === 'ecran' && i < 3) {
        b.box('stockscreen', [0.06, 0.34, 0.38], [0.05, y + 0.17, zz], black, p)
        b.box('stockstand', [0.18, 0.02, 0.14], [0, y + 0.01, zz], black, p)
      } else if (fill === 'petit' || i === 3) b.box('stockbox', [0.36, 0.2 + ((k + i) % 2) * 0.08, 0.36], [0, y + 0.12, zz], carton, p)
    }
  }
  // Volume de visée (invisible) pour ouvrir le stock.
  const pick = noShadow(keepSeparate(b.box('stockpick', [0.5, 2, L], [x, 1, z])))
  pick.rotation.y = rot
  pick.visibility = 0
  pick.isPickable = true
  pick.metadata = { stock: true, keep: true, noShadow: true }
}

/** Distance à laquelle la porte s'ouvre pour un badge autorisé. */
const OPEN_DIST = 2

export interface StockRoom {
  /** Porte à badge : s'ouvre (vers l'intérieur) si un joueur autorisé approche. */
  updateDoor(dt: number, px: number, pz: number, access: boolean): void
}

export function buildStockRoom(b: Builder): StockRoom {
  const r = STOCK_ROOM
  const wallMat = b.mat(COL.wall2, { specular: 0.04 })
  const frame = b.mat('#5d646c', { specular: 0.4, gloss: 64 })
  const w = r.x1 - r.x0
  const d = r.z1 - r.z0
  const cx = (r.x0 + r.x1) / 2
  const cz = (r.z0 + r.z1) / 2
  // Murs (le local est fermé, porte à l'ouest face à l'allée).
  b.solid('stockwall', [w, H, T], [cx, H / 2, r.z0 + T / 2], wallMat)
  b.solid('stockwall', [w, H, T], [cx, H / 2, r.z1 - T / 2], wallMat)
  b.solid('stockwall', [T, H, d], [r.x1 - T / 2, H / 2, cz], wallMat)
  const d0 = r.doorZ - r.doorW / 2
  const d1 = r.doorZ + r.doorW / 2
  b.solid('stockwall', [T, H, d0 - r.z0], [r.x0 + T / 2, H / 2, (r.z0 + d0) / 2], wallMat)
  b.solid('stockwall', [T, H, r.z1 - d1], [r.x0 + T / 2, H / 2, (d1 + r.z1) / 2], wallMat)
  b.solid('stocklintel', [T, H - 2.15, r.doorW], [r.x0 + T / 2, (H + 2.15) / 2, r.doorZ], wallMat)
  for (const z of [d0, d1]) b.box('stockjamb', [T + 0.04, 2.15, 0.05], [r.x0 + T / 2, 1.075, z], frame)
  b.box('stockhead', [T + 0.04, 0.05, r.doorW + 0.1], [r.x0 + T / 2, 2.15, r.doorZ], frame)

  // Porte battante pleine, gonds côté nord, qui s'ouvre vers l'intérieur du local.
  const hinge = new TransformNode('stockhinge', b.scene)
  hinge.position.set(r.x0 + T / 2, 0, d1 - 0.03)
  const leafMat = b.mat('#6b737c', { specular: 0.35, gloss: 64 })
  const leafW = r.doorW - 0.06
  const leaf = keepSeparate(b.solid('stockdoor', [0.045, 2.1, leafW], [0, 1.05, -leafW / 2], leafMat, hinge))
  keepSeparate(b.box('stockhandle', [0.12, 0.025, 0.025], [-0.07, 1.05, -leafW + 0.1], COL.alu, hinge))
  keepSeparate(b.box('stockplate', [0.012, 0.2, 0.05], [-0.025, 1.05, -leafW + 0.1], COL.alu, hinge))
  // Lecteur de badge côté allée (visable : « accès refusé » pour les autres rôles)
  const readerZ = d0 - 0.3
  b.box('stockreader', [0.03, 0.14, 0.09], [r.x0 - 0.015, 1.25, readerZ], '#1b1f24')
  const readerLed = keepSeparate(noShadow(b.box('stockreaderled', [0.005, 0.012, 0.05], [r.x0 - 0.032, 1.3, readerZ], b.mat('#e03131', { emissive: 1 }))))
  for (const [name, size, pos] of [
    ['stockreaderpick', [0.3, 0.9, 0.6], [r.x0 - 0.15, 1.2, readerZ]],
    ['stockdoorpick', [0.3, 2.1, r.doorW], [r.x0 - 0.12, 1.05, r.doorZ]],
  ] as const) {
    const pick = b.box(name, size, pos)
    pick.isVisible = false
    pick.isPickable = true
    pick.metadata = { badge: 'stock', keep: true, noShadow: true }
  }
  // Plafonnier
  noShadow(b.box('stocklight', [1.2, 0.02, 0.3], [cx, H - 0.012, cz], b.mat('#ffffff', { emissive: 0.9 })))
  // Étagères : le long du mur est et des murs nord et sud.
  rack(b, r.x1 - 0.36, cz, 0, 'pc')
  rack(b, cx - 0.15, r.z1 - 0.36, -Math.PI / 2, 'ecran')
  rack(b, cx - 0.15, r.z0 + 0.36, Math.PI / 2, 'petit')
  // Panneau à côté de la porte, côté allée : centré sur le pan de mur libre entre le cadre de la porte et
  // l'angle (la cloison de la salle serveurs commence juste après, à z1).
  sign(b, 'stock-door', [0.66, 0.24], [r.x0 - 0.01, 1.6, (d1 + 0.03 + r.z1) / 2], Math.PI / 2, (ctx, cw, ch) => {
    ctx.fillStyle = '#22262b'
    ctx.fillRect(0, 0, cw, ch)
    ctx.fillStyle = '#12b5a6'
    ctx.fillRect(0, 0, 10, ch)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ffffff'
    fitText(ctx, 'STOCK INFORMATIQUE', cw / 2 + 5, ch * 0.4, cw - 40, ch * 0.32)
    ctx.fillStyle = '#adb5bd'
    fitText(ctx, 'Support et administrateur', cw / 2 + 5, ch * 0.75, cw - 40, ch * 0.2, 500)
  }, { ppm: 300 })

  let openness = 0
  return {
    updateDoor(dt, px, pz, access) {
      const near = Math.hypot(px - r.x0, pz - r.doorZ) < OPEN_DIST
      const target = near && access ? 1 : 0
      if (openness === target) return
      openness = target > openness ? Math.min(1, openness + dt * 1.8) : Math.max(0, openness - dt * 1.4)
      // Ease : démarre et s'arrête en douceur.
      const e = openness * openness * (3 - 2 * openness)
      hinge.rotation.y = -e * (Math.PI / 2) * 0.95
      leaf.checkCollisions = openness < 0.05
      readerLed.material = b.mat(openness > 0 ? COL.led : '#e03131', { emissive: 1 })
    },
  }
}
