import { COLLEAGUES } from '@/data/colleagues'
import { ZONES, type ZoneId } from '@/data/teams'
import { CreatePlane, TransformNode } from '@/game/babylon'
import { seededRng, type Rng } from '@/logic/random'
import { COL, noShadow, type Builder } from './builder'
import { SEAT_TOP, officeChair } from './furniture'
import { ISLANDS } from './layout'
import { OFFICE } from './office'
import { succulent } from './plants'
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

  const plastic = b.mat('#23272c', { specular: 0.25, gloss: 40 })
  const shell = b.mat('#2c3036', { specular: 0.3, gloss: 48 })
  const led = b.mat('#7fd3ff', { emissive: 1, specular: 0 })
  const screen = texturedMat(b, 'screen', { emissive: 0.85, specular: 0.4, gloss: 128 })
  const dual = n % 3 === 0
  const laptop = n % 4 === 1

  // Écran(s) : dalle à bords fins, coque arrière, pied incliné sur socle ovale, câble.
  for (const mx of dual ? [-0.3, 0.3] : [0]) {
    const m = new TransformNode('monitor', b.scene)
    m.parent = root
    m.position.set(mx, 0, -0.22)
    m.rotation.y = dual ? (mx < 0 ? 0.18 : -0.18) : 0
    b.cyl('mbase', { h: 0.012, d: 0.24, t: 24 }, [0, DESK_Y + 0.006, -0.03], shell, m).scaling.z = 0.7
    b.box('mneck', [0.05, 0.3, 0.025], [0, DESK_Y + 0.16, -0.075], shell, m).rotation.x = 0.1
    b.box('mback', [0.42, 0.24, 0.045], [0, DESK_Y + 0.34, -0.06], shell, m)
    b.box('bezel', [0.6, 0.355, 0.018], [0, DESK_Y + 0.35, -0.03], COL.screenBezel, m)
    b.box('chin', [0.6, 0.022, 0.022], [0, DESK_Y + 0.181, -0.03], plastic, m)
    b.box('screen', [0.586, 0.33, 0.002], [0, DESK_Y + 0.355, -0.0205], screen, m)
    noShadow(b.box('mled', [0.006, 0.004, 0.002], [0.27, DESK_Y + 0.181, -0.019], led, m))
    noShadow(b.box('mcable', [0.007, 0.3, 0.007], [0.03, DESK_Y + 0.08, -0.1], '#111316', m))
    if (!dual && n % 2 === 0) b.box('webcam', [0.08, 0.022, 0.03], [0, DESK_Y + 0.54, -0.03], plastic, m)
  }

  // Clavier (touches dessinées) et souris arrondie sur son tapis
  b.box('kb', [0.44, 0.016, 0.14], [0, DESK_Y + 0.008, 0.16], '#1c1f23', root)
  const keys = noShadow(b.ground('keys', 0.43, 0.13, texturedMat(b, 'keyboard', { uScale: -1, specular: 0.15 })))
  keys.parent = root
  keys.position.set(0, DESK_Y + 0.0165, 0.16)
  b.box('pad', [0.24, 0.003, 0.2], [0.36, DESK_Y + 0.002, 0.16], '#1d2024', root)
  b.sphere('mouse', 0.062, [0.36, DESK_Y + 0.004, 0.17], plastic, root, 12).scaling.set(1, 0.55, 1.7)
  b.box('wheel', [0.006, 0.01, 0.014], [0.36, DESK_Y + 0.02, 0.145], '#4a5058', root)

  if (laptop) {
    // Portable sur réhausseur, écran ouvert, branché au moniteur
    const lp = new TransformNode('laptop', b.scene)
    lp.parent = root
    lp.position.set(-0.56, DESK_Y, -0.12)
    lp.rotation.y = 0.35
    const alu = b.mat('#b5bbc2', { specular: 0.5, gloss: 64 })
    b.box('riser', [0.26, 0.006, 0.22], [0, 0.06, 0], alu, lp).rotation.x = -0.25
    b.box('riserleg', [0.22, 0.06, 0.01], [0, 0.03, -0.1], alu, lp)
    const base = new TransformNode('lpbase', b.scene)
    base.parent = lp
    base.position.set(0, 0.065, 0)
    base.rotation.x = -0.25
    b.box('lpbody', [0.32, 0.016, 0.22], [0, 0.008, 0], alu, base)
    b.box('lpkeys', [0.28, 0.002, 0.1], [0, 0.017, 0.02], '#2a2e33', base)
    const lid = new TransformNode('lplid', b.scene)
    lid.parent = base
    lid.position.set(0, 0.016, -0.11)
    lid.rotation.x = 0.35
    b.box('lplid', [0.32, 0.21, 0.008], [0, 0.105, 0], alu, lid)
    b.box('lpscreen', [0.29, 0.18, 0.002], [0, 0.108, 0.005], screen, lid)
  } else {
    // Unité centrale au sol, façade vers le collaborateur
    const pcx = -0.56
    const pcz = -0.12
    b.box('tower', [0.19, 0.42, 0.42], [pcx, 0.235, pcz], shell, root)
    for (const fx of [-0.07, 0.07]) for (const fz of [-0.17, 0.17]) b.box('towerfoot', [0.03, 0.025, 0.03], [pcx + fx, 0.0125, pcz + fz], '#111316', root)
    const front = CreatePlane('towerfront', { width: 0.18, height: 0.41 }, b.scene)
    front.material = texturedMat(b, 'tower', { specular: 0.2 })
    front.parent = root
    front.position.set(pcx, 0.235, pcz + 0.2105)
    front.rotation.y = Math.PI
    front.isPickable = false
    noShadow(front)
    noShadow(b.cyl('towerled', { h: 0.003, d: 0.012, t: 10 }, [pcx, 0.235 + 0.205 - 0.3 * 0.41, pcz + 0.212], led, root)).rotation.x = Math.PI / 2
    // Téléphone IP : socle incliné, écran, combiné
    if (n % 2 === 0) {
      const ph = new TransformNode('deskphone', b.scene)
      ph.parent = root
      ph.position.set(-0.6, DESK_Y, -0.18)
      ph.rotation.y = 0.25
      b.box('phbase', [0.2, 0.035, 0.17], [0, 0.03, 0], plastic, ph).rotation.x = -0.2
      noShadow(b.box('phscreen', [0.08, 0.002, 0.045], [0.03, 0.05, -0.03], b.mat('#9fc4d8', { emissive: 0.5 }), ph)).rotation.x = -0.2
      b.box('phkeys', [0.07, 0.002, 0.06], [0.03, 0.05, 0.035], '#3a3f46', ph).rotation.x = -0.2
      b.capsule('handset', 0.022, 0.2, [-0.07, 0.06, 0], plastic, ph).rotation.x = Math.PI / 2
    }
  }

  if (rng() < 0.7) {
    const mx = laptop ? -0.3 : -0.5
    b.cyl('mug', { h: 0.1, d: 0.08, t: 16 }, [mx, DESK_Y + 0.05, 0.14], b.mat(MUG_COLORS[n % MUG_COLORS.length]!, { specular: 0.4, gloss: 64 }), root)
    b.cyl('coffee', { h: 0.002, d: 0.07, t: 16 }, [mx, DESK_Y + 0.088, 0.14], '#3b2416', root)
    b.box('mughandle', [0.012, 0.05, 0.03], [mx + 0.045, DESK_Y + 0.05, 0.14], MUG_COLORS[n % MUG_COLORS.length], root)
  }
  if (rng() < 0.6) {
    const paper = b.box('paper', [0.21, 0.004, 0.297], [0.6, DESK_Y + 0.003, 0.05], '#f4f4f0', root)
    paper.rotation.y = (rng() - 0.5) * 0.6
  }
  if (rng() < 0.5) {
    // Pot à crayons
    b.cyl('penpot', { h: 0.1, d: 0.07, t: 14 }, [0.66, DESK_Y + 0.05, -0.3], '#3a3f45', root)
    ;['#1f4fbf', '#c92a2a', '#222'].forEach((c, i) => {
      const pen = b.cyl('pen', { h: 0.14, d: 0.008, t: 6 }, [0.66 + (i - 1) * 0.015, DESK_Y + 0.1, -0.3 + (i % 2) * 0.01], c, root)
      pen.rotation.z = (i - 1) * 0.12
    })
  }
  if (!laptop && rng() < 0.35) succulent(b, root, [-0.72, DESK_Y, 0.0], rng)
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
