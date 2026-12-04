import { CreatePlane, TransformNode } from '@/game/babylon'
import { COL, noShadow, type Builder } from './builder'
import { SEAT_TOP, officeChair } from './furniture'
import { MEETING_ROOMS } from './layout'
import { OFFICE } from './office'
import { toWorld, type SeatRegistry } from './seats'
import { fitText, sign, type Sign } from './signs'
import { texturedMat } from './textures'

const GLASS_H = 2.6
const BASE = 0.12
const DOOR_W = 1.1
const TABLE_Y = 0.74
/** Pas des pastilles dépolies sur les vitres (m). */
const DOT_STEP = 0.05

/** Ce qu'affiche l'écran de réservation à l'entrée d'une salle. */
export interface RoomBooking {
  now: { title: string; until: string } | null
  next: { title: string; at: string } | null
}

export interface RoomPanel {
  room: string
  sign: Sign
}

/** Dessin de l'écran de réservation : vert = libre, rouge = occupée. */
export function drawBooking(label: string, b: RoomBooking) {
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = b.now ? '#b3261e' : '#1f7a4d'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    fitText(ctx, label, w * 0.06, h * 0.07, w * 0.88, h * 0.15)
    fitText(ctx, b.now ? 'OCCUPÉE' : 'LIBRE', w * 0.06, h * 0.27, w * 0.88, h * 0.2, 800)
    ctx.globalAlpha = 0.92
    if (b.now) fitText(ctx, `${b.now.title} — jusqu’à ${b.now.until}`, w * 0.06, h * 0.52, w * 0.88, h * 0.1, 500)
    if (b.next) fitText(ctx, `Ensuite ${b.next.at} : ${b.next.title}`, w * 0.06, h * 0.72, w * 0.88, h * 0.09, 500)
    else fitText(ctx, 'Plus de réunion aujourd’hui', w * 0.06, h * 0.72, w * 0.88, h * 0.09, 500)
    ctx.globalAlpha = 1
  }
}

/**
 * Salle de réunion vitrée contre le mur nord : façade avec bande dépolie et porte vitrée ouverte,
 * table, 6 fauteuils (places assises), écran, tableau blanc mobile, écran de réservation.
 */
function meetingRoom(b: Builder, reg: SeatRegistry, room: (typeof MEETING_ROOMS)[number], npcs: string[]): RoomPanel {
  const { x, z, w, d } = room
  const root = new TransformNode('room', b.scene)
  root.position.set(x, 0, z)
  // Verre légèrement dépoli : un voile laiteux brouille l'intérieur sans le cacher (un vrai flou
  // demanderait un second rendu de la scène à chaque image, trop lourd pour les PC de salle).
  const glass = b.mat('#e4edf3', { alpha: 0.38, emissive: 0.18, specular: 0.45, gloss: 90 })
  const alu = b.mat('#8d959e', { specular: 0.4, gloss: 64 })
  const yMid = BASE + GLASS_H / 2
  const H = OFFICE.height

  /**
   * Deux rangées de pastilles dépolies (signalétique des parois vitrées, à hauteur des yeux
   * d'un enfant et d'un adulte) : la vitre reste transparente sur toute sa hauteur.
   */
  const manifestation = (len: number, px: number, pz: number, alongX: boolean) => {
    const dots = texturedMat(b, 'dots', { uScale: Math.round(len / DOT_STEP), tint: '#eef2f5', specular: 0.2 })
    for (const y of [0.95, 1.6]) {
      // Plan au cœur de la vitre, visible des deux côtés (matériau découpé)
      const p = noShadow(CreatePlane('dots', { width: len, height: DOT_STEP }, b.scene))
      p.material = dots
      p.parent = root
      p.position.set(px, y, pz)
      p.rotation.y = alongX ? 0 : Math.PI / 2
      p.isPickable = false
    }
  }

  /** Pan vitré de longueur `len` centré en (px, pz) du repère de la salle. */
  const pane = (len: number, px: number, pz: number, alongX: boolean) => {
    const size = (t: number, h: number) => (alongX ? ([len, h, t] as const) : ([t, h, len] as const))
    noShadow(b.solid('glass', size(0.03, GLASS_H), [px, yMid, pz], glass, root))
    manifestation(len - 0.1, px, pz, alongX)
    b.box('rail', size(0.08, BASE), [px, BASE / 2, pz], alu, root)
    b.box('rail', size(0.08, 0.06), [px, BASE + GLASS_H, pz], alu, root)
    b.box('bulkhead', size(0.1, H - BASE - GLASS_H), [px, (H + BASE + GLASS_H) / 2, pz], COL.wall, root)
    for (const e of [-len / 2, len / 2]) {
      const [ex, ez] = alongX ? [px + e, pz] : [px, pz + e]
      b.box('post', [0.06, GLASS_H + BASE, 0.06], [ex, (GLASS_H + BASE) / 2, ez], alu, root)
    }
  }
  const front = -d / 2
  const doorX = w / 2 - 1.2
  const leftLen = doorX - DOOR_W / 2 + w / 2
  const rightLen = w / 2 - doorX - DOOR_W / 2
  pane(leftLen, -w / 2 + leftLen / 2, front, true)
  pane(rightLen, w / 2 - rightLen / 2, front, true)
  b.box('doorhead', [DOOR_W, H - BASE - GLASS_H + 0.06, 0.1], [doorX, (H + GLASS_H + BASE) / 2 - 0.03, front], COL.wall, root)
  if (x - w / 2 > -OFFICE.width / 2 + 0.5) pane(d, -w / 2, 0, false)
  pane(d, w / 2, 0, false)
  // Porte vitrée ouverte vers l'intérieur, le long de la façade
  const leafX = doorX + DOOR_W / 2 - 0.02
  const leafZ = front + DOOR_W / 2
  const leafD = DOOR_W - 0.05
  noShadow(b.box('doorleaf', [0.03, GLASS_H - 0.02, leafD], [leafX, yMid, leafZ], glass, root))
  manifestation(leafD - 0.1, leafX, leafZ, false)
  // Profilés haut et bas de la porte, poignée bâton
  b.box('doorrail', [0.05, 0.08, leafD], [leafX, BASE + 0.05, leafZ], alu, root)
  b.box('doorrail', [0.05, 0.05, leafD], [leafX, BASE + GLASS_H - 0.04, leafZ], alu, root)
  b.box('doorhandle', [0.025, 0.6, 0.025], [leafX - 0.06, 1.05, front + DOOR_W - 0.12], alu, root)
  for (const dy of [-0.22, 0.22]) b.box('doorhandlefix', [0.05, 0.02, 0.02], [leafX - 0.035, 1.05 + dy, front + DOOR_W - 0.12], alu, root)

  // Moquette de la salle
  const carpet = noShadow(b.ground('roomcarpet', w - 0.1, d - 0.1, texturedMat(b, 'carpet', { uScale: w, vScale: d, tint: '#7d8fb0' })))
  carpet.parent = root
  carpet.position.y = 0.008

  // Nom de la salle sur la bande dépolie, côté open space
  sign(b, `name-${room.label}`, [1.6, 0.28], [-w / 2 + 1.4, 1.25, front - 0.025], 0, (ctx, cw, ch) => {
    ctx.fillStyle = '#22262b'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    fitText(ctx, room.label, 4, ch / 2, cw - 8, ch * 0.7, 700)
  }, { parent: root, alpha: true })

  // Écran de réservation à côté de la porte
  b.box('panelframe', [0.3, 0.22, 0.02], [doorX - DOOR_W / 2 - 0.25, 1.45, front - 0.02], '#1b1f24', root)
  const panel = sign(b, `booking-${room.label}`, [0.27, 0.19], [doorX - DOOR_W / 2 - 0.25, 1.45, front - 0.032], 0,
    drawBooking(room.label, { now: null, next: null }), { parent: root, emissive: 0.9, ppm: 1000, dynamic: true })

  // Table (dans l'axe nord-sud, face à l'écran) + piètement
  b.solid('mtable', [1.3, 0.05, 3.4], [0, TABLE_Y, 0.3], texturedMat(b, 'wood', { specular: 0.2, gloss: 48 }), root)
  b.box('mleg', [1.0, 0.7, 0.08], [0, 0.36, -0.9], COL.metal, root)
  b.box('mleg', [1.0, 0.7, 0.08], [0, 0.36, 1.5], COL.metal, root)
  b.box('confphone', [0.24, 0.04, 0.24], [0, TABLE_Y + 0.045, 0.3], '#2a2e33', root)

  // 6 fauteuils (3 de chaque côté), tournés vers la table
  let n = 0
  for (const sx of [-1, 1]) {
    for (const lz of [-0.6, 0.3, 1.2]) {
      const faceY = sx < 0 ? Math.PI / 2 : -Math.PI / 2
      officeChair(b, root, sx * 1.05, lz, faceY + Math.PI, COL.chairFabric)
      const [wx, wz] = toWorld(x, z, 0, sx * 1.05, lz)
      reg.addFacing('meeting', room.name, wx, wz, faceY, SEAT_TOP, { table: { y: TABLE_Y, dist: 0.55 }, npc: npcs[n] || null })
      n++
    }
  }

  // Écran mural au fond (mur nord), avec une diapo
  b.box('tvframe', [1.9, 1.1, 0.05], [0, 1.6, d / 2 - 0.2], COL.screenBezel, root)
  sign(b, `tv-${room.label}`, [1.82, 1.02], [0, 1.6, d / 2 - 0.228], 0, (ctx, cw, ch) => {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, cw, ch)
    ctx.fillStyle = '#12b5a6'
    ctx.fillRect(0, 0, cw, ch * 0.06)
    ctx.fillStyle = '#1b2430'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    fitText(ctx, 'TechShop — Sprint 12', cw * 0.07, ch * 0.18, cw * 0.86, ch * 0.11)
    ctx.fillStyle = '#4a5568'
    const lines = ['Objectif : paiement en 3 fois', 'Démo client vendredi 15 h', 'Points de blocage ?']
    lines.forEach((l, i) => fitText(ctx, '•  ' + l, cw * 0.09, ch * (0.42 + i * 0.13), cw * 0.8, ch * 0.07, 500))
  }, { parent: root, emissive: 0.75, ppm: 300 })

  // Tableau blanc mobile près de la vitre latérale
  const wb = new TransformNode('whiteboard', b.scene)
  wb.parent = root
  wb.position.set(w / 2 - 0.7, 0, 0.6)
  wb.rotation.y = Math.PI / 2
  b.box('wbframe', [1.6, 1.0, 0.04], [0, 1.4, 0], alu, wb)
  sign(b, `wb-${room.label}`, [1.54, 0.94], [0, 1.4, -0.025], 0, (ctx, cw, ch) => {
    ctx.fillStyle = '#fbfbfa'
    ctx.fillRect(0, 0, cw, ch)
    ctx.strokeStyle = '#2b5fb4'
    ctx.lineWidth = 3
    ctx.strokeRect(cw * 0.08, ch * 0.2, cw * 0.22, ch * 0.18)
    ctx.strokeRect(cw * 0.42, ch * 0.2, cw * 0.22, ch * 0.18)
    ctx.strokeRect(cw * 0.42, ch * 0.6, cw * 0.22, ch * 0.18)
    ctx.beginPath()
    ctx.moveTo(cw * 0.3, ch * 0.29)
    ctx.lineTo(cw * 0.42, ch * 0.29)
    ctx.moveTo(cw * 0.53, ch * 0.38)
    ctx.lineTo(cw * 0.53, ch * 0.6)
    ctx.stroke()
    ctx.fillStyle = '#c92a2a'
    ctx.font = `600 ${Math.round(ch * 0.07)}px Segoe UI, Arial`
    ctx.fillText('API paiement ?', cw * 0.7, ch * 0.3)
  }, { parent: wb, ppm: 200 })
  for (const s of [-0.7, 0.7]) {
    b.box('wbleg', [0.04, 1.9, 0.04], [s, 0.95, 0], alu, wb)
    b.box('wbfoot', [0.06, 0.04, 0.6], [s, 0.02, 0], alu, wb)
  }
  b.box('wbtray', [1.2, 0.03, 0.08], [0, 0.88, -0.05], alu, wb)

  return { room: room.name, sign: panel }
}

/** PNJ déjà en réunion dans la salle 1 (atelier en cours). */
const ROOM_NPCS: string[][] = [['#1a9e6b', '', '#9333ea', '', '#e8590c'], []]

export function buildMeetingRooms(b: Builder, reg: SeatRegistry): RoomPanel[] {
  return MEETING_ROOMS.map((r, i) => meetingRoom(b, reg, r, ROOM_NPCS[i] ?? []))
}
