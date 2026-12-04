import { COLLEAGUES } from '@/data/colleagues'
import { ZONES, type ZoneId } from '@/data/teams'
import { TransformNode } from '@/game/babylon'
import { seededRng, type Rng } from '@/logic/random'
import { COL, noShadow, type Builder } from './builder'
import { SEAT_TOP, officeChair } from './furniture'
import { ISLANDS } from './layout'
import { OFFICE } from './office'
import { toWorld, type Seat, type SeatRegistry } from './seats'
import { texturedMat } from './textures'

export const CHAIR_COLORS = ['#2f3742', '#3b4a5e', '#2f4a44', '#4a3b52']
const MUG_COLORS = ['#e8590c', '#ffffff', '#1a9e6b', '#3b5bdb', '#f0a500']
export const DESK_W = 1.6
const DESK_D = 0.8
export const CHAIR_DIST = 0.9
export const STAND_DIST = 0.75
export const DESK_Y = 0.76

/** Postes des collègues PNJ (îlot,place → couleur du haut, qui les identifie). */
const NPC_SEATS: Record<string, string> = Object.fromEntries(COLLEAGUES.map((c) => [c.seat, c.shirt]))

/**
 * Poste équipé (bureau 160 × 80, caisson, écran(s), clavier…). Repère local : écran vers -z,
 * fauteuil vers +z.
 */
export function deskMesh(b: Builder, rng: Rng, x: number, z: number, rot: number, n: number) {
  const root = new TransformNode('desk', b.scene)
  root.position.set(x, 0, z)
  root.rotation.y = rot
  const metal = b.mat('#d9dcdf', { specular: 0.35, gloss: 48 })
  const dark = b.mat(COL.metal, { specular: 0.5, gloss: 64 })

  b.solid('dtop', [DESK_W - 0.02, 0.03, DESK_D], [0, DESK_Y - 0.015, 0], texturedMat(b, 'wood', { specular: 0.18, gloss: 48 }), root)
  for (const sx of [-0.76, 0.76]) {
    b.box('dleg', [0.05, DESK_Y - 0.03, 0.05], [sx, (DESK_Y - 0.03) / 2, 0.3], metal, root)
    b.box('dleg', [0.05, DESK_Y - 0.03, 0.05], [sx, (DESK_Y - 0.03) / 2, -0.3], metal, root)
    b.box('dfoot', [0.06, 0.03, DESK_D - 0.05], [sx, 0.015, 0], metal, root)
  }
  b.box('cabletray', [DESK_W - 0.2, 0.08, 0.12], [0, DESK_Y - 0.1, -0.3], dark, root)
  // Caisson mobile 3 tiroirs
  const ped = b.mat('#e3e5e7', { specular: 0.2 })
  b.solid('pedestal', [0.42, 0.56, 0.55], [0.5, 0.3, -0.05], ped, root)
  for (let k = 0; k < 3; k++) b.box('drawer', [0.36, 0.004, 0.01], [0.5, 0.18 + k * 0.17, 0.226], '#b7bcc2', root)
  for (let k = 0; k < 3; k++) b.box('pull', [0.12, 0.015, 0.015], [0.5, 0.24 + k * 0.17, 0.232], dark, root)

  // Écran(s) sur bras
  const screen = texturedMat(b, 'screen', { emissive: 0.85, specular: 0.4, gloss: 128 })
  const dual = n % 3 === 0
  const monitors = dual ? [-0.3, 0.3] : [0]
  for (const mx of monitors) {
    const turn = dual ? (mx < 0 ? 0.18 : -0.18) : 0
    const m = new TransformNode('monitor', b.scene)
    m.parent = root
    m.position.set(mx, 0, -0.22)
    m.rotation.y = turn
    b.box('mbase', [0.24, 0.012, 0.17], [0, DESK_Y + 0.006, -0.02], dark, m)
    b.box('mneck', [0.05, 0.3, 0.03], [0, DESK_Y + 0.16, -0.05], dark, m)
    b.box('bezel', [0.6, 0.36, 0.025], [0, DESK_Y + 0.35, -0.03], COL.screenBezel, m)
    b.box('screen', [0.57, 0.32, 0.004], [0, DESK_Y + 0.35, -0.016], screen, m)
  }

  // Clavier, souris, tapis, téléphone de bureau, mug, papiers, petite plante
  b.box('kb', [0.44, 0.02, 0.14], [0, DESK_Y + 0.01, 0.16], '#25292e', root)
  b.box('pad', [0.24, 0.003, 0.2], [0.36, DESK_Y + 0.002, 0.16], '#1d2024', root)
  b.box('mouse', [0.06, 0.03, 0.1], [0.36, DESK_Y + 0.015, 0.16], '#25292e', root)
  if (n % 2 === 0) {
    b.box('deskphone', [0.2, 0.05, 0.18], [-0.6, DESK_Y + 0.025, -0.15], '#2a2e33', root).rotation.x = -0.15
  }
  if (rng() < 0.7) b.cyl('mug', { h: 0.1, d: 0.08, t: 12 }, [-0.55, DESK_Y + 0.05, 0.12], MUG_COLORS[n % MUG_COLORS.length], root)
  if (rng() < 0.6) {
    const paper = b.box('paper', [0.21, 0.004, 0.297], [0.6, DESK_Y + 0.003, 0.05], '#f4f4f0', root)
    paper.rotation.y = (rng() - 0.5) * 0.6
  }
  if (rng() < 0.3) {
    b.cyl('minipot', { h: 0.1, dTop: 0.1, dBottom: 0.08, t: 10 }, [-0.68, DESK_Y + 0.05, -0.3], '#f2efe8', root)
    b.sphere('succulent', 0.13, [-0.68, DESK_Y + 0.14, -0.3], b.mat(COL.plant2, { specular: 0.1 }), root, 5)
  }
  return root
}

/**
 * Îlots de 2 × 3 postes face à face séparés par une cloisonnette acoustique, suspension linéaire
 * au-dessus. Chaque poste est une place `desk` du registre.
 */
export function buildDesks(b: Builder, reg: SeatRegistry): Seat[] {
  const rng = seededRng(311)
  const desks: Seat[] = []
  const felt = (zone: ZoneId) => texturedMat(b, 'felt', { uScale: 2, tint: ZONES[zone].felt })
  const light = b.mat('#ffffff', { emissive: 1, specular: 0 })
  const lampBody = b.mat('#2b2f34', { specular: 0.4 })

  ISLANDS.forEach((isl, k) => {
    // Cloisonnette centrale et retours latéraux
    b.solid('screen', [DESK_W * 3, 0.48, 0.04], [isl.x, DESK_Y + 0.24, isl.z], felt(isl.zone))
    b.box('screencap', [DESK_W * 3, 0.015, 0.05], [isl.x, DESK_Y + 0.485, isl.z], '#b9bec4')
    // Suspension linéaire au-dessus de l'îlot
    const H = OFFICE.height
    b.box('pendant', [DESK_W * 3 - 0.4, 0.06, 0.16], [isl.x, H - 0.55, isl.z], lampBody)
    noShadow(b.box('pendantled', [DESK_W * 3 - 0.44, 0.01, 0.12], [isl.x, H - 0.585, isl.z], light))
    for (const s of [-1, 1]) noShadow(b.box('cable', [0.006, 0.5, 0.006], [isl.x + s * 2, H - 0.27, isl.z], '#555'))

    for (let side = 0; side < 2; side++) {
      // side 0 : rangée sud, on regarde vers +z (bureau tourné de PI) ; side 1 : rangée nord.
      const rot = side === 0 ? Math.PI : 0
      const dz = side === 0 ? -DESK_D / 2 : DESK_D / 2
      for (let c = 0; c < 3; c++) {
        const slot = side * 3 + c
        const cx = isl.x + (c - 1) * DESK_W
        const cz = isl.z + dz
        deskMesh(b, rng, cx, cz, rot, k * 6 + slot)
        const [chairX, chairZ] = toWorld(cx, cz, rot, 0, CHAIR_DIST)
        officeChair(b, null, chairX, chairZ, rot, CHAIR_COLORS[(k + slot) % CHAIR_COLORS.length]!)
        const [ix, iz] = toWorld(cx, cz, rot, 0, CHAIR_DIST + STAND_DIST)
        const [px, pz] = toWorld(cx, cz, rot, 0, 0.4)
        desks.push(
          reg.add(
            {
              kind: 'desk', place: ZONES[isl.zone].nom, chairX, chairZ, faceY: rot + Math.PI, seatTop: SEAT_TOP,
              ix, iz, table: { y: DESK_Y, dist: 0.5 }, npc: NPC_SEATS[`${k},${slot}`] ?? null, zone: isl.zone, island: k,
            },
            { x: px, z: pz, w: DESK_W - 0.1, d: 1.6, h: 1.4, rotY: rot },
          ),
        )
      }
    }
  })
  return desks
}
