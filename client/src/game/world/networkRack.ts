import { keepSeparate, noShadow, type Builder } from './builder'
import { SERVER_ROOM } from './layout'
import { fitText, sign } from './signs'

/** Ce que montre la face avant de la baie (brassage, LED des ports, pare-feu). */
export interface RackView {
  /** Port du panneau → port du switch. */
  patch: Record<number, number>
  /** État des 24 ports du switch. */
  ports: ('connected' | 'notconnect' | 'disabled')[]
  vpn: boolean
}

export interface NetworkRack {
  redraw(v: RackView): void
}

const W = 0.62
const H = 1.9
/** Bandes de la face avant (fractions de la hauteur, depuis le haut). */
const BAND = { patch: [0.05, 0.11], switch: [0.19, 0.25], fw: [0.3, 0.36] } as const

function portXY(i: number, w: number, top: number, bottom: number) {
  const col = (i - 1) % 12
  const row = Math.floor((i - 1) / 12)
  const x0 = w * 0.1
  const step = (w * 0.86) / 12
  const hh = bottom - top
  return { x: x0 + col * step, y: top + hh * (0.18 + row * 0.44), s: step * 0.72, h: hh * 0.34 }
}

function draw(ctx: CanvasRenderingContext2D, w: number, h: number, v: RackView) {
  ctx.textBaseline = 'top'
  ctx.fillStyle = '#1d2228'
  ctx.fillRect(0, 0, w, h)
  // Montants percés
  ctx.fillStyle = '#2c333b'
  ctx.fillRect(0, 0, w * 0.05, h)
  ctx.fillRect(w * 0.95, 0, w * 0.05, h)
  ctx.fillStyle = '#e9ecef'
  ctx.textAlign = 'left'
  fitText(ctx, 'BAIE RÉSEAU R01', w * 0.08, h * 0.025, w * 0.84, h * 0.02, 800)

  const band = (b: readonly [number, number], fill: string, label: string) => {
    const t = b[0] * h
    const bh = (b[1] - b[0]) * h
    ctx.fillStyle = fill
    ctx.fillRect(w * 0.05, t, w * 0.9, bh)
    ctx.fillStyle = '#adb5bd'
    ctx.textAlign = 'left'
    fitText(ctx, label, w * 0.07, t + bh * 0.08, w * 0.5, bh * 0.12, 700)
    return [t, t + bh] as const
  }
  const [pt, pb] = band(BAND.patch, '#cfd4da', 'PANNEAU DE BRASSAGE')
  const [st, sb] = band(BAND.switch, '#3a4149', 'SW-ETAGE-01')
  const [ft, fb] = band(BAND.fw, '#8f1d1d', 'FW-01')

  // Prises du panneau, ports du switch
  for (let i = 1; i <= 24; i++) {
    const p = portXY(i, w, pt, pb)
    ctx.fillStyle = '#1b1f24'
    ctx.fillRect(p.x, p.y, p.s, p.h)
    const q = portXY(i, w, st, sb)
    ctx.fillStyle = '#111418'
    ctx.fillRect(q.x, q.y, q.s, q.h)
    const st2 = v.ports[i - 1]
    ctx.fillStyle = st2 === 'connected' ? '#40c057' : st2 === 'disabled' ? '#f59f00' : '#343a40'
    ctx.fillRect(q.x, q.y - q.h * 0.28, q.s * 0.4, q.h * 0.2)
  }
  // Pare-feu : LED alimentation, WAN, VPN
  for (let k = 0; k < 3; k++) {
    ctx.fillStyle = k < 2 || v.vpn ? '#40c057' : '#343a40'
    ctx.beginPath()
    ctx.arc(w * (0.6 + k * 0.1), (ft + fb) / 2, (fb - ft) * 0.12, 0, Math.PI * 2)
    ctx.fill()
  }
  // Cordons de brassage
  ctx.lineWidth = Math.max(2, w * 0.012)
  for (const [pp, port] of Object.entries(v.patch)) {
    const a = portXY(Number(pp), w, pt, pb)
    const b = portXY(port, w, st, sb)
    ctx.strokeStyle = '#4dabf7'
    ctx.beginPath()
    ctx.moveTo(a.x + a.s / 2, a.y + a.h)
    ctx.bezierCurveTo(a.x + a.s / 2, a.y + a.h + h * 0.05, b.x + b.s / 2, b.y - h * 0.05, b.x + b.s / 2, b.y + b.h / 2)
    ctx.stroke()
  }
  // Uplink du switch vers le pare-feu
  const u = portXY(24, w, st, sb)
  ctx.strokeStyle = '#ffd43b'
  ctx.beginPath()
  ctx.moveTo(u.x + u.s / 2, u.y + u.h)
  ctx.bezierCurveTo(u.x + u.s / 2, ft - h * 0.02, w * 0.85, ft - h * 0.02, w * 0.85, (ft + fb) / 2)
  ctx.stroke()

  // Serveurs et onduleur en dessous
  for (let k = 0; k < 6; k++) {
    const t = h * (0.42 + k * 0.07)
    ctx.fillStyle = k === 5 ? '#2b2f33' : '#262c33'
    ctx.fillRect(w * 0.05, t, w * 0.9, h * 0.06)
    ctx.fillStyle = '#40c057'
    ctx.fillRect(w * 0.85, t + h * 0.025, w * 0.03, h * 0.01)
  }
  ctx.fillStyle = '#868e96'
  fitText(ctx, 'ONDULEUR', w * 0.08, h * 0.79, w * 0.4, h * 0.015, 700)
}

/**
 * Baie réseau contre le mur est de la salle serveurs : panneau de brassage, switch d'étage,
 * pare-feu. La face avant reflète le brassage et l'état des ports ; on y vise pour intervenir.
 */
export function buildNetworkRack(b: Builder): NetworkRack {
  const x = SERVER_ROOM.x1 - 0.55
  const z = SERVER_ROOM.z0 + 3
  b.solid('netrack', [0.9, 2.0, 0.72], [x, 1.0, z], b.mat('#20252b', { specular: 0.25, gloss: 48 }))
  const face = x - 0.455
  const initial: RackView = { patch: {}, ports: [], vpn: false }
  const s = sign(b, 'netrack', [W, H], [face, 1.0, z], Math.PI / 2, (ctx, w, h) => draw(ctx, w, h, initial), { dynamic: true, ppm: 420, emissive: 0.25 })
  // Zones visables : switch (et brassage) en haut, pare-feu en dessous.
  const yOf = (f: number) => 1.0 + H / 2 - f * H
  const zone = (name: string, top: number, bottom: number, equipment: string) => {
    const m = noShadow(keepSeparate(b.box(name, [0.25, yOf(top) - yOf(bottom), W], [face - 0.1, (yOf(top) + yOf(bottom)) / 2, z])))
    m.isVisible = false
    m.isPickable = true
    m.metadata = { equipment, keep: true, noShadow: true }
  }
  zone('netpick-sw', BAND.patch[0] - 0.01, BAND.switch[1] + 0.02, 'switch')
  zone('netpick-fw', BAND.fw[0] - 0.02, BAND.fw[1] + 0.03, 'firewall')
  // Petit tag au-dessus de la baie
  sign(b, 'netracktag', [0.6, 0.14], [face - 0.002, 2.12, z], Math.PI / 2, (ctx, w, h) => {
    ctx.fillStyle = '#0b7285'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    fitText(ctx, 'RÉSEAU — SWITCH / PARE-FEU', w / 2, h / 2, w * 0.92, h * 0.5, 800)
  })
  return { redraw: (v) => s.redraw((ctx, w, h) => draw(ctx, w, h, v)) }
}
