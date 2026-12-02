import { TransformNode } from '@/game/babylon'
import { COL, type Builder } from './builder'

/** Salle serveurs dans le coin arrière droit : 2 cloisons + 4 baies avec LEDs. */
export function buildServerRoom(b: Builder) {
  const srv = new TransformNode('srv', b.scene)
  srv.position.set(15, 0, 9.5)
  b.solid('srvwallA', { width: 0.3, height: 3, depth: 9 }, [0, 1.5, -0.5], COL.wall2, srv)
  b.solid('srvwallB', { width: 9, height: 3, depth: 0.3 }, [-4, 1.5, 4], COL.wall2, srv)
  for (let i = 0; i < 4; i++) {
    const x = -1 - i * 1.3
    b.solid('rack', { width: 1, height: 2.2, depth: 1.2 }, [x, 1.1, 1], COL.serverRack, srv)
    for (let l = 0; l < 5; l++)
      b.box('led', { width: 0.12, height: 0.08, depth: 0.04 }, [x + 0.35, 0.5 + l * 0.33, 1.62], COL.led, srv)
  }
}
