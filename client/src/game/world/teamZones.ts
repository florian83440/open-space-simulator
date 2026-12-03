import { ZONES, type ZoneId } from '@/data/teams'
import { TransformNode } from '@/game/babylon'
import { seededRng } from '@/logic/random'
import { COL, noShadow, type Builder } from './builder'
import { plant, shelf } from './decor'
import { CHAIR_DIST, DESK_W, DESK_Y, STAND_DIST, deskMesh } from './desks'
import { SEAT_TOP, officeChair } from './furniture'
import { MANAGER_DESKS, MANAGER_OFFICE, PARTITIONS } from './layout'
import { OFFICE } from './office'
import { toWorld, type SeatRegistry } from './seats'
import { fitText, sign } from './signs'
import { texturedMat } from './textures'

// Découpage de l'open space en espaces d'équipe : cloisons acoustiques entre les bandes, panneau
// suspendu au-dessus de chaque zone, et bureau vitré de la direction des projets (managers PNJ).

const H = OFFICE.height
const PART_H = 1.5

/** Couleur de haut des managers PNJ assis au bureau de la direction. */
export const OFFICE_NPC_SHIRTS = ['#343a40', '#7c5a3a', '#1864ab'] as const

/** Cloison acoustique sur pieds alu (bloque le joueur). */
function partitions(b: Builder) {
  const felt = texturedMat(b, 'felt', { uScale: 3, tint: '#b8c0c8' })
  const alu = b.mat(COL.alu, { specular: 0.4, gloss: 64 })
  for (const p of PARTITIONS) {
    const len = p.z1 - p.z0
    const z = (p.z0 + p.z1) / 2
    b.solid('partition', [0.06, PART_H - 0.08, len], [p.x, 0.08 + (PART_H - 0.08) / 2, z], felt)
    b.box('partcap', [0.08, 0.02, len], [p.x, PART_H + 0.01, z], alu)
    for (const e of [p.z0 + 0.05, p.z1 - 0.05]) {
      b.box('partpost', [0.05, PART_H, 0.05], [p.x, PART_H / 2, e], alu)
      b.box('partfoot', [0.45, 0.03, 0.06], [p.x, 0.015, e], alu)
    }
  }
}

const SUBTITLE: Record<ZoneId, string> = {
  a: 'Projet TechShop',
  b: 'Projet TechShop',
  transverse: 'Production & Support · DevOps · Admin · Cyber',
}

/** Panneau suspendu double face au nom de la zone. */
function zoneSign(b: Builder, zone: ZoneId, x: number, z: number) {
  const info = ZONES[zone]
  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = '#f8f9fa'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = info.color
    ctx.fillRect(0, 0, h * 0.14, h)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#22262b'
    fitText(ctx, info.nom, h * 0.32, h * 0.38, w - h * 0.5, h * 0.4, 800, 'Segoe UI, Arial, sans-serif')
    ctx.fillStyle = '#5c6670'
    fitText(ctx, SUBTITLE[zone], h * 0.32, h * 0.76, w - h * 0.5, h * 0.2, 600, 'Segoe UI, Arial, sans-serif')
  }
  const size = [2.4, 0.5] as const
  const y = 2.3
  b.box('zsignback', [size[0], size[1], 0.03], [x, y, z], '#d9dde1')
  sign(b, `zone-${zone}-s`, size, [x, y, z - 0.017], 0, draw, { ppm: 200 })
  sign(b, `zone-${zone}-n`, size, [x, y, z + 0.017], Math.PI, draw, { ppm: 200 })
  for (const s of [-1, 1]) noShadow(b.box('zsigncable', [0.006, H - y - size[1] / 2, 0.006], [x + s * 1, (H + y + size[1] / 2) / 2, z], '#555'))
}

/**
 * Bureau vitré de la direction des projets : cloisons vitrées (porte ouverte au nord), moquette,
 * trois postes occupés par les managers PNJ, bibliothèque et tableau des projets.
 */
function managerOffice(b: Builder, reg: SeatRegistry) {
  const { x0, x1, z0, z1, doorX, doorW } = MANAGER_OFFICE
  const zs = z0 + 0.15 // devant la façade
  const glass = b.mat(COL.glass, { alpha: 0.16, specular: 0.7, gloss: 160 })
  const alu = b.mat('#8d959e', { specular: 0.4, gloss: 64 })
  const pane = (len: number, x: number, z: number, alongX: boolean) => {
    const size = (t: number, h: number) => (alongX ? ([len, h, t] as const) : ([t, h, len] as const))
    noShadow(b.solid('offglass', size(0.04, H - 0.12), [x, (H - 0.12) / 2 + 0.06, z], glass))
    b.box('offrail', size(0.08, 0.06), [x, 0.03, z], alu)
    b.box('offhead', size(0.08, 0.06), [x, H - 0.03, z], alu)
    for (const e of [-len / 2, len / 2]) b.box('offpost', [0.06, H, 0.06], alongX ? [x + e, H / 2, z] : [x, H / 2, z + e], alu)
  }
  pane(z1 - zs, x0, (zs + z1) / 2, false)
  pane(z1 - zs, x1, (zs + z1) / 2, false)
  const dl = doorX - doorW / 2
  const dr = doorX + doorW / 2
  pane(dl - x0, (x0 + dl) / 2, z1, true)
  pane(x1 - dr, (dr + x1) / 2, z1, true)
  b.box('offdoorhead', [doorW, H - 2.25, 0.1], [doorX, (H + 2.25) / 2, z1], COL.wall)

  const carpet = noShadow(b.ground('offcarpet', x1 - x0 - 0.1, z1 - zs - 0.1, texturedMat(b, 'carpet', { uScale: x1 - x0, vScale: z1 - zs, tint: '#8f8a80' })))
  carpet.position.set((x0 + x1) / 2, 0.009, (zs + z1) / 2)

  // Plaque à côté de la porte, côté open space
  sign(b, 'offplate', [1.1, 0.26], [dl - 0.75, 1.75, z1 + 0.03], Math.PI, (ctx, w, h) => {
    ctx.fillStyle = '#22262b'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    fitText(ctx, 'Direction des projets', w / 2, h / 2, w * 0.9, h * 0.45, 700, 'Segoe UI, Arial, sans-serif')
  }, { ppm: 300 })

  // Postes des managers (écran vers la façade, fauteuil côté porte)
  const rng = seededRng(905)
  MANAGER_DESKS.forEach(([cx, cz], i) => {
    deskMesh(b, rng, cx, cz, 0, i * 2)
    const [chairX, chairZ] = toWorld(cx, cz, 0, 0, CHAIR_DIST)
    officeChair(b, null, chairX, chairZ, 0, '#1f2328')
    const [ix, iz] = toWorld(cx, cz, 0, 0, CHAIR_DIST + STAND_DIST)
    const [px, pz] = toWorld(cx, cz, 0, 0, 0.4)
    reg.add(
      {
        kind: 'desk', place: 'Direction des projets', chairX, chairZ, faceY: Math.PI, seatTop: SEAT_TOP,
        ix, iz, table: { y: DESK_Y, dist: 0.5 }, npc: OFFICE_NPC_SHIRTS[i]!,
      },
      { x: px, z: pz, w: DESK_W - 0.1, d: 1.6, h: 1.4, rotY: 0 },
    )
  })

  shelf(b, x1 - 0.4, (z0 + z1) / 2 - 0.3, 0)

  // Tableau des projets sur la cloison ouest (côté intérieur)
  const wb = new TransformNode('offboard', b.scene)
  wb.position.set(x0 + 0.06, 0, -11.2)
  wb.rotation.y = -Math.PI / 2 // face à l'intérieur (est)
  b.box('offboardframe', [1.8, 1.05, 0.03], [0, 1.6, 0], '#c9ced3', wb)
  sign(b, 'offboard', [1.72, 0.97], [0, 1.6, -0.02], 0, (ctx, w, h) => {
    const f = 'Segoe UI, Arial, sans-serif'
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#22262b'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    fitText(ctx, 'Portefeuille projets', w * 0.05, h * 0.1, w * 0.9, h * 0.09, 800, f)
    const rows: [string, string, string][] = [
      ['TechShop — API', 'Courrier Sud + Vol de Nuit', ZONES.a.color],
      ['Exploitation & support', 'Pôle Aéropostale', ZONES.transverse.color],
      ['Appli Mobile', 'autre plateau', '#868e96'],
      ['Paiement en ligne', 'autre plateau', '#868e96'],
    ]
    rows.forEach(([p, t, c], i) => {
      const y = h * (0.3 + i * 0.17)
      ctx.fillStyle = c
      ctx.fillRect(w * 0.05, y - h * 0.05, w * 0.015, h * 0.1)
      ctx.fillStyle = '#22262b'
      fitText(ctx, p, w * 0.09, y, w * 0.5, h * 0.06, 700, f)
      ctx.fillStyle = '#5c6670'
      fitText(ctx, t, w * 0.6, y, w * 0.36, h * 0.055, 500, f)
    })
  }, { parent: wb, ppm: 260 })
}

/** Espaces d'équipe et bureau de la direction. */
export function buildTeamZones(b: Builder, reg: SeatRegistry) {
  partitions(b)
  zoneSign(b, 'a', -14.5, -6)
  zoneSign(b, 'b', -7, -6)
  zoneSign(b, 'transverse', 0.5, -6)
  // Grandes plantes entre les tableaux des deux équipes et en bout de cloison
  plant(b, -10.75, 6.4, 1.15)
  plant(b, -3.25, 6.4, 1.15)
  managerOffice(b, reg)
}
