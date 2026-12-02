import { TransformNode } from '@/game/babylon'
import { COL, type Builder } from './builder'

/** Un poste de travail en libre accès. */
export interface Desk {
  /** Centre du bureau. */
  cx: number
  cz: number
  rot: number
  /** Position assise. */
  chairX: number
  chairZ: number
  /** Où le joueur se tient pour interagir. */
  ix: number
  iz: number
  /** Orientation assise (tourné vers l'écran). */
  faceY: number
  occupied: boolean
  /** Couleur du PNJ assis à ce poste, s'il y en a un. */
  npc: string | null
}

const SEAT_COLORS = ['#3b5bdb', '#e8590c', '#1a9e6b', '#9333ea']
const ROWS = 2
const COLS = 4

/** Postes déjà occupés par des PNJ, repérés par [rangée, colonne]. */
const NPC_SEATS: Record<string, string> = {
  '0,0': '#1a9e6b',
  '0,2': '#e8590c',
  '1,1': '#9333ea',
}

function deskMesh(b: Builder, x: number, z: number, rot: number, seatColor: string) {
  const root = new TransformNode('desk', b.scene)
  root.position.set(x, 0, z)
  root.rotation.y = rot
  b.solid('dtop', { width: 2.2, height: 0.12, depth: 1.1 }, [0, 0.78, 0], COL.deskTop, root)
  b.box('dleg', { width: 2.1, height: 0.74, depth: 0.05 }, [0, 0.37, -0.5], COL.desk, root) // panneau côté écran
  b.box('scr', { width: 0.9, height: 0.56, depth: 0.06 }, [0, 1.2, -0.35], COL.screen, root) // écran au fond
  b.box('scrface', { width: 0.78, height: 0.44, depth: 0.02 }, [0, 1.2, -0.315], COL.screenOn, root) // face allumée
  b.box('kb', { width: 0.6, height: 0.04, depth: 0.12 }, [0, 0.86, 0.12], '#2b3340', root) // clavier
  const chair = new TransformNode('chair', b.scene)
  chair.parent = root
  chair.position.set(0, 0, 0.95)
  b.box('cseat', { width: 0.55, height: 0.1, depth: 0.55 }, [0, 0.5, 0], seatColor, chair)
  b.box('cback', { width: 0.55, height: 0.6, depth: 0.1 }, [0, 0.8, 0.28], seatColor, chair)
  return root
}

/** Deux rangées de 4 postes, la 2ᵉ rangée retournée. */
export function buildDesks(b: Builder): Desk[] {
  const desks: Desk[] = []
  let i = 0
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = -12 + c * 5.2
      const z = -6 + r * 7
      const rot = r === 0 ? 0 : Math.PI
      const cc = Math.cos(rot)
      deskMesh(b, x, z, rot, SEAT_COLORS[i++ % SEAT_COLORS.length]!)
      const npc = NPC_SEATS[`${r},${c}`] ?? null
      desks.push({
        cx: x, cz: z, rot,
        chairX: x, chairZ: z + 0.95 * cc,
        ix: x, iz: z + 1.6 * cc,
        faceY: rot + Math.PI,
        occupied: npc !== null,
        npc,
      })
    }
  }
  return desks
}
