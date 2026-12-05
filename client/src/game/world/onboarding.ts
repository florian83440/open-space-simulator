import type { AbstractMesh } from '@/game/babylon'
import { getRole, type RoleId } from '@/data/roles'
import { ZONES, type ZoneId } from '@/data/teams'
import { seededRng } from '@/logic/random'
import { LOT_CHAIN, SUPPORT_CHAIN } from '@/logic/welcome'
import { COL, type Builder } from './builder'
import { CHAIR_DIST, DESK_Y, deskMesh, STAND_DIST } from './desks'
import { officeChair, SEAT_TOP } from './furniture'
import { ONBOARDING, ONBOARDING_PLACE } from './layout'
import { OFFICE } from './office'
import { plant } from './plants'
import { toWorld, type Seat, type SeatRegistry } from './seats'
import { fitText, sign, type Sign } from './signs'
import { texturedMat } from './textures'

// Salle d'intégration du premier jour : une petite salle fermée, un seul poste, le tableau
// « Comment avance un lot » où le rôle du joueur est mis en avant, et Claire (game/manager.ts).
// Hors de l'étage : ses meshes restent séparés (pas de fusion avec l'open space, pas d'ombre) et
// sont désactivés dès que le joueur a rejoint l'open space.

const H = OFFICE.height
const T = 0.2

export interface OnboardingRoom {
  /** Le poste de la salle (place `desk`, sans espace ni îlot). */
  seat: Seat
  /** Tableau de l'organisation du projet, redessiné selon le rôle du joueur. */
  board: Sign
  /** Affiche ou retire la salle (plus rien à dessiner une fois l'intégration finie). */
  setEnabled(on: boolean): void
}

/** Tableau : la chaîne d'un lot, les rôles en appui, les deux équipes ; le rôle du joueur en ambre. */
export function drawOnboardingBoard(role: RoleId, zone: ZoneId) {
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = '#f7f7f4'
    ctx.fillRect(0, 0, w, h)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#22262b'
    fitText(ctx, 'Projet TechShop — comment avance un lot', w / 2, h * 0.09, w * 0.9, h * 0.075, 800)

    const n = LOT_CHAIN.length
    const gap = w * 0.018
    const bw = (w * 0.94 - gap * (n - 1)) / n
    const bh = h * 0.3
    const y = h * 0.2
    LOT_CHAIN.forEach((s, i) => {
      const x = w * 0.03 + i * (bw + gap)
      const mine = s.who.includes(role)
      const client = s.who.includes('client')
      ctx.fillStyle = mine ? '#F5B83D' : client ? '#dde3ea' : '#ffffff'
      ctx.fillRect(x, y, bw, bh)
      ctx.strokeStyle = mine ? '#b7791f' : '#3b4149'
      ctx.lineWidth = mine ? 6 : 3
      ctx.strokeRect(x, y, bw, bh)
      ctx.fillStyle = '#22262b'
      fitText(ctx, s.label, x + bw / 2, y + bh * 0.3, bw * 0.9, bh * 0.2, 800)
      ctx.fillStyle = '#4a525b'
      const words = s.what.split(' ')
      const half = Math.ceil(words.length / 2)
      fitText(ctx, words.slice(0, half).join(' '), x + bw / 2, y + bh * 0.6, bw * 0.9, bh * 0.13, 500)
      fitText(ctx, words.slice(half).join(' '), x + bw / 2, y + bh * 0.78, bw * 0.9, bh * 0.13, 500)
      if (mine) {
        ctx.fillStyle = '#b7791f'
        fitText(ctx, '▲ toi', x + bw / 2, y + bh + h * 0.045, bw, h * 0.05, 800)
      }
      if (i < n - 1) {
        // Flèche vers l'étape suivante
        ctx.fillStyle = '#3b4149'
        const ax = x + bw + gap / 2
        ctx.beginPath()
        ctx.moveTo(ax - gap * 0.35, y + bh / 2 - gap * 0.45)
        ctx.lineTo(ax + gap * 0.45, y + bh / 2)
        ctx.lineTo(ax - gap * 0.35, y + bh / 2 + gap * 0.45)
        ctx.fill()
      }
    })

    // Rôles en appui
    const sy = h * 0.66
    ctx.fillStyle = '#22262b'
    ctx.textAlign = 'left'
    fitText(ctx, 'En appui des équipes :', w * 0.03, sy, w * 0.3, h * 0.05, 700)
    const cw = w * 0.14
    SUPPORT_CHAIN.forEach((id, i) => {
      const x = w * 0.33 + i * (cw + gap)
      const mine = id === role
      ctx.fillStyle = mine ? '#F5B83D' : '#ffffff'
      ctx.fillRect(x, sy - h * 0.045, cw, h * 0.09)
      ctx.strokeStyle = mine ? '#b7791f' : '#3b4149'
      ctx.lineWidth = mine ? 6 : 3
      ctx.strokeRect(x, sy - h * 0.045, cw, h * 0.09)
      ctx.fillStyle = '#22262b'
      ctx.textAlign = 'center'
      fitText(ctx, getRole(id).court, x + cw / 2, sy, cw * 0.9, h * 0.05, 700)
    })

    // Équipes
    const ty = h * 0.86
    const tw = w * 0.29
    ;(['a', 'b', 'transverse'] as const).forEach((z, i) => {
      const x = w * 0.03 + i * (tw + w * 0.02)
      ctx.fillStyle = ZONES[z].color
      ctx.fillRect(x, ty - h * 0.06, tw, h * 0.12)
      if (z === zone) {
        ctx.strokeStyle = '#F5B83D'
        ctx.lineWidth = 10
        ctx.strokeRect(x, ty - h * 0.06, tw, h * 0.12)
      }
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      fitText(ctx, ZONES[z].nom + (z === zone ? ' (toi)' : ''), x + tw / 2, ty, tw * 0.9, h * 0.055, 700)
    })
  }
}

export function buildOnboarding(b: Builder, reg: SeatRegistry): OnboardingRoom {
  const before = new Set<AbstractMesh>(b.scene.meshes)
  const r = ONBOARDING
  const w = r.x1 - r.x0
  const d = r.z1 - r.z0
  const cx = (r.x0 + r.x1) / 2
  const cz = (r.z0 + r.z1) / 2

  // Sol, plafond lumineux, murs pleins avec plinthes (salle aveugle : on ne voit pas dehors).
  const carpet = b.ground('obcarpet', w, d, texturedMat(b, 'carpet', { uScale: w, vScale: d }))
  carpet.position.set(cx, 0, cz)
  carpet.checkCollisions = true
  const ceil = b.ground('obceiling', w, d, texturedMat(b, 'ceiling', { uScale: w / 0.6, vScale: d / 0.6, emissive: 0.7 }))
  ceil.rotation.x = Math.PI
  ceil.position.set(cx, H, cz)
  const panel = b.mat('#ffffff', { emissive: 1, specular: 0 })
  for (const x of [-2, 2]) for (const z of [cz - 1.2, cz + 1.2]) b.box('oblight', [1.2, 0.02, 0.6], [x, H - 0.012, z], panel)
  const paint = texturedMat(b, 'paint', { uScale: 4, vScale: 1 })
  const base = b.mat(COL.baseboard)
  const wall = (len: number, x: number, z: number, alongX: boolean) => {
    const size = (t: number, hh: number) => (alongX ? ([len, hh, t] as const) : ([t, hh, len] as const))
    b.solid('obwall', size(T, H), [x, H / 2, z], paint)
    b.box('obbase', size(T + 0.04, 0.1), [x, 0.05, z], base)
  }
  wall(w + 2 * T, cx, r.z1 + T / 2, true)
  wall(w + 2 * T, cx, r.z0 - T / 2, true)
  wall(d, r.x0 - T / 2, cz, false)
  wall(d, r.x1 + T / 2, cz, false)

  // Tableau de l'organisation du projet, sur le mur nord, face à l'entrée du joueur.
  b.box('obboardframe', [3.8, 1.9, 0.04], [0.3, 1.6, r.z1 - 0.02], '#5d646c')
  const board = sign(b, 'onboarding-board', [3.6, 1.7], [0.3, 1.6, r.z1 - 0.045], 0, drawOnboardingBoard('dev', 'a'), { emissive: 0.55, dynamic: true, ppm: 300 })

  // Logo de l'entreprise sur le mur ouest.
  sign(b, 'onboarding-logo', [2.2, 0.6], [r.x0 + 0.01, 1.9, cz - 0.4], -Math.PI / 2, (ctx, cw, ch) => {
    ctx.fillStyle = '#12b5a6'
    ctx.fillRect(0, ch * 0.15, ch * 0.7, ch * 0.7)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    fitText(ctx, 'T', ch * 0.35, ch * 0.52, ch * 0.6, ch * 0.55, 900)
    ctx.fillStyle = '#22262b'
    ctx.textAlign = 'left'
    fitText(ctx, 'TechCorp', ch * 0.9, ch * 0.45, cw - ch, ch * 0.62, 800)
    ctx.fillStyle = '#5c6670'
    fitText(ctx, 'Bienvenue dans l’équipe', ch * 0.92, ch * 0.85, cw - ch, ch * 0.16, 500)
  }, { alpha: true, ppm: 200 })

  // Porte (fermée) sur le mur est, vers l'open space.
  b.box('obdoor', [0.05, 2.1, 0.95], [r.x1 - 0.03, 1.05, cz + 1.2], '#8a6b4a')
  b.box('obdoorframe', [0.06, 2.2, 1.08], [r.x1 - 0.015, 1.1, cz + 1.2], '#5d646c')
  b.box('obhandle', [0.06, 0.03, 0.14], [r.x1 - 0.08, 1.02, cz + 0.85], COL.metal)
  sign(b, 'onboarding-exit', [0.9, 0.2], [r.x1 - 0.01, 2.35, cz + 1.2], Math.PI / 2, (ctx, cw, ch) => {
    ctx.fillStyle = '#1a9e6b'
    ctx.fillRect(0, 0, cw, ch)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    fitText(ctx, 'Open space →', cw / 2, ch / 2, cw * 0.9, ch * 0.6, 700)
  }, { emissive: 0.6, ppm: 200 })

  plant(b, r.x0 + 0.5, r.z1 - 0.5)
  plant(b, r.x1 - 0.5, r.z0 + 0.5, 0.8)

  // Le poste de découverte, au sud-est : écran vers le mur sud, fauteuil vers le tableau.
  const dx = 1.9
  const dz = r.z0 + 0.9
  deskMesh(b, seededRng(77), dx, dz, 0, 0)
  const [chairX, chairZ] = toWorld(dx, dz, 0, 0, CHAIR_DIST)
  officeChair(b, null, chairX, chairZ, 0, '#3b4a5e')
  const [ix, iz] = toWorld(dx, dz, 0, 0, CHAIR_DIST + STAND_DIST)
  const [px, pz] = toWorld(dx, dz, 0, 0, 0.4)
  const seat = reg.add(
    { kind: 'desk', place: ONBOARDING_PLACE, chairX, chairZ, faceY: Math.PI, seatTop: SEAT_TOP, ix, iz, table: { y: DESK_Y, dist: 0.5 } },
    { x: px, z: pz, w: 1.5, d: 1.6, h: 1.4 },
  )

  // Hors de l'étage : pas de fusion avec l'open space (boîtes englobantes immenses) ni d'ombre
  // (la carte d'ombre couvrirait les deux).
  const meshes = b.scene.meshes.filter((m) => !before.has(m))
  // Vidé : sinon `setEnabled` (même portée) garderait en vie tous les meshes de l'étage, y compris
  // les milliers de pièces détruites après leur fusion (mergeStaticMeshes).
  before.clear()
  for (const m of meshes) m.metadata = { ...(m.metadata ?? {}), keep: true, noShadow: true, outside: true }

  return {
    seat,
    board,
    setEnabled: (on) => meshes.forEach((m) => m.setEnabled(on)),
  }
}
