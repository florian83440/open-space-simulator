import { TransformNode, type Mesh } from '@/game/babylon'
import { seededRng } from '@/logic/random'
import { COL, keepSeparate, type Builder } from './builder'

/**
 * Salle serveurs : 2 cloisons + 4 baies (porte perforée, poignée) avec LEDs qui clignotent.
 * Renvoie l'animation à appeler à chaque frame.
 */
export function buildServerRoom(b: Builder) {
  const srv = new TransformNode('srv', b.scene)
  srv.position.set(15, 0, 9.5)
  b.solid('srvwallA', [0.3, 3, 9], [0, 1.5, -0.5], COL.wall2, srv)
  b.solid('srvwallB', [9, 3, 0.3], [-4, 1.5, 4], COL.wall2, srv)

  const on = b.mat(COL.led, { emissive: 1, specular: 0 })
  const amber = b.mat('#ffb020', { emissive: 1, specular: 0 })
  const off = b.mat(COL.ledOff, { specular: 0 })
  const door = b.mat('#2a3038', { specular: 0.3, gloss: 48 })
  const leds: { mesh: Mesh; lit: typeof on; period: number; phase: number }[] = []
  const rng = seededRng(2024)

  for (let i = 0; i < 4; i++) {
    const x = -1 - i * 1.3
    b.solid('rack', [1, 2.2, 1.2], [x, 1.1, 1], b.mat(COL.serverRack, { specular: 0.25, gloss: 48 }), srv)
    b.box('rackdoor', [0.9, 2.0, 0.02], [x, 1.1, 1.61], door, srv)
    for (let s = 0; s < 14; s++) b.box('vent', [0.7, 0.015, 0.005], [x - 0.05, 0.3 + s * 0.12, 1.623], '#14181d', srv)
    b.box('handle', [0.02, 0.18, 0.03], [x + 0.38, 1.1, 1.635], COL.alu, srv)
    for (let l = 0; l < 6; l++) {
      const lit = l === 2 && i === 1 ? amber : on
      const mesh = keepSeparate(b.box('led', [0.03, 0.03, 0.01], [x + 0.38, 0.5 + l * 0.22, 1.63], lit, srv))
      leds.push({ mesh, lit, period: 0.15 + rng() * 0.9, phase: rng() * 10 })
    }
  }

  /** Clignotement pseudo-aléatoire, déterministe (fonction du temps). */
  return (t: number) => {
    for (const led of leds) {
      const blink = Math.sin((t + led.phase) / led.period) > -0.3
      const m = blink ? led.lit : off
      if (led.mesh.material !== m) led.mesh.material = m
    }
  }
}
