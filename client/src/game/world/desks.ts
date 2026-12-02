import { TransformNode } from '@/game/babylon'
import { COL, type Builder } from './builder'
import { officeChair } from './furniture'
import { texturedMat } from './textures'

/** Un poste de travail en libre accès. */
export interface Desk {
  index: number
  /** Centre du bureau. */
  cx: number
  cz: number
  rot: number
  /** Position du fauteuil. */
  chairX: number
  chairZ: number
  /** Où le joueur se tient debout devant le poste (en se levant). */
  ix: number
  iz: number
  /** Orientation assise (tourné vers l'écran). */
  faceY: number
  occupied: boolean
  /** Couleur de haut du PNJ assis à ce poste, s'il y en a un. */
  npc: string | null
}

const CHAIR_COLORS = ['#2f3742', '#3b4a5e', '#2f4a44', '#4a3b52']
const MUG_COLORS = ['#e8590c', '#ffffff', '#1a9e6b', '#3b5bdb', '#f0a500']
const ROWS = 2
const COLS = 4
const CHAIR_DIST = 0.95
const STAND_DIST = 1.6

/** Postes déjà occupés par des PNJ, repérés par [rangée, colonne]. */
const NPC_SEATS: Record<string, string> = {
  '0,0': '#1a9e6b',
  '0,2': '#e8590c',
  '1,1': '#9333ea',
}

/** Bureau équipé. Repère local : écran vers -z, fauteuil vers +z. */
function deskMesh(b: Builder, d: Desk) {
  const root = new TransformNode('desk', b.scene)
  root.position.set(d.cx, 0, d.cz)
  root.rotation.y = d.rot
  const metal = b.mat(COL.metal, { specular: 0.5, gloss: 64 })

  // Plateau (bloque le joueur) + piètement métal + voile de fond
  b.solid('dtop', [1.8, 0.04, 0.85], [0, 0.74, 0], texturedMat(b, 'wood', { specular: 0.18, gloss: 48 }), root)
  for (const sx of [-0.85, 0.85]) for (const sz of [-0.36, 0.36]) b.box('dleg', [0.05, 0.72, 0.05], [sx, 0.36, sz], metal, root)
  for (const sx of [-0.85, 0.85]) b.box('dfoot', [0.06, 0.03, 0.8], [sx, 0.015, 0], metal, root)
  b.box('modesty', [1.68, 0.36, 0.02], [0, 0.5, -0.38], '#4b5157', root)

  // Écran sur pied
  b.box('mbase', [0.24, 0.015, 0.17], [0, 0.768, -0.24], metal, root)
  b.box('mneck', [0.05, 0.3, 0.03], [0, 0.92, -0.27], metal, root)
  b.box('bezel', [0.64, 0.38, 0.03], [0, 1.1, -0.25], COL.screenBezel, root)
  b.box('screen', [0.6, 0.34, 0.004], [0, 1.1, -0.234], b.mat(COL.screenOn, { emissive: 0.85, specular: 0.4, gloss: 128 }), root)

  // Clavier, souris, mug, papiers
  b.box('kb', [0.44, 0.02, 0.14], [0, 0.77, 0.2], '#25292e', root)
  b.box('mouse', [0.06, 0.03, 0.1], [0.34, 0.775, 0.2], '#25292e', root)
  b.cyl('mug', { h: 0.1, d: 0.08, t: 12 }, [-0.62, 0.81, -0.1], MUG_COLORS[d.index % MUG_COLORS.length], root)
  const paper = b.box('paper', [0.21, 0.004, 0.297], [0.6, 0.762, -0.05], '#f4f4f0', root)
  paper.rotation.y = 0.25 * (d.index % 2 ? 1 : -1)

  officeChair(b, root, 0, CHAIR_DIST, 0, CHAIR_COLORS[d.index % CHAIR_COLORS.length]!)

  // Volume invisible que le réticule vise pour interagir (bureau + fauteuil).
  const pick = b.box('deskpick', [1.9, 1.4, 2.0], [0, 0.7, 0.4], undefined, root)
  pick.isVisible = false
  pick.isPickable = true
  pick.metadata = { deskIndex: d.index, keep: true, noShadow: true }
  return root
}

/** Deux rangées de 4 postes, la 2ᵉ rangée retournée. */
export function buildDesks(b: Builder): Desk[] {
  const desks: Desk[] = []
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = -12 + c * 5.2
      const z = -6 + r * 7
      const rot = r === 0 ? 0 : Math.PI
      const cc = Math.cos(rot)
      const npc = NPC_SEATS[`${r},${c}`] ?? null
      const d: Desk = {
        index: desks.length,
        cx: x, cz: z, rot,
        chairX: x, chairZ: z + CHAIR_DIST * cc,
        ix: x, iz: z + STAND_DIST * cc,
        faceY: rot + Math.PI,
        occupied: npc !== null,
        npc,
      }
      deskMesh(b, d)
      desks.push(d)
    }
  }
  return desks
}
