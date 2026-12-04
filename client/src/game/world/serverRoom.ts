import { TransformNode, type Mesh } from '@/game/babylon'
import { seededRng } from '@/logic/random'
import { COL, keepSeparate, noShadow, type Builder } from './builder'
import { SERVER_ROOM } from './layout'
import { OFFICE } from './office'
import { fitText, sign } from './signs'
import { texturedMat } from './textures'

const DOOR_W = 1.1
const DOOR_H = 2.15
/** Distance à laquelle la porte s'ouvre pour un badge autorisé. */
const OPEN_DIST = 2.2

export interface ServerRoom {
  /** Clignotement des LEDs. */
  animate(t: number): void
  /** Porte à badge : s'ouvre si le joueur autorisé approche. */
  updateDoor(dt: number, px: number, pz: number, access: boolean): void
}

/**
 * Salle serveurs fermée dans l'angle nord-est : faux plancher technique, deux rangées de baies
 * face à face (allée froide), climatiseur, porte coulissante à badge (Admin et Cyber).
 */
export function buildServerRoom(b: Builder): ServerRoom {
  const { x0, x1, z0, z1, doorX } = SERVER_ROOM
  const H = OFFICE.height
  const wallMat = texturedMat(b, 'paint', { uScale: 4, vScale: 1, tint: '#dfe3e7' })
  const base = b.mat(COL.baseboard)

  // Cloisons : ouest (x = x0) et sud (z = z0) percée de la porte
  b.solid('srvwall', [0.2, H, z1 - z0], [x0, H / 2, (z0 + z1) / 2], wallMat)
  const dl = doorX - DOOR_W / 2
  const dr = doorX + DOOR_W / 2
  b.solid('srvwall', [dl - x0, H, 0.2], [(x0 + dl) / 2, H / 2, z0], wallMat)
  b.solid('srvwall', [x1 - dr, H, 0.2], [(dr + x1) / 2, H / 2, z0], wallMat)
  b.solid('srvlintel', [DOOR_W, H - DOOR_H, 0.2], [doorX, (H + DOOR_H) / 2, z0], wallMat)
  b.box('srvbase', [x1 - x0, 0.1, 0.24], [(x0 + x1) / 2, 0.05, z0], base)
  b.box('srvbase', [0.24, 0.1, z1 - z0], [x0, 0.05, (z0 + z1) / 2], base)

  // Porte coulissante (glisse derrière la cloison, côté est)
  const door = keepSeparate(b.solid('srvdoor', [DOOR_W, DOOR_H, 0.05], [doorX, DOOR_H / 2, z0 - 0.14], b.mat('#5b636c', { specular: 0.35, gloss: 64 })))
  const doorWin = keepSeparate(noShadow(b.box('srvdoorwin', [0.3, 0.9, 0.01], [doorX - 0.2, 1.45, z0 - 0.17], b.mat('#bcd3e6', { alpha: 0.45, specular: 0.8 }))))
  const doorBar = keepSeparate(b.box('srvdoorbar', [0.03, 0.5, 0.04], [doorX + 0.42, 1.05, z0 - 0.18], COL.alu))
  const doorParts = [door, doorWin, doorBar].map((m) => ({ m, x: m.position.x }))

  // Lecteur de badge (visable) et signalétique
  b.box('reader', [0.09, 0.14, 0.03], [dl - 0.3, 1.25, z0 - 0.115], '#1b1f24')
  const readerLed = keepSeparate(noShadow(b.box('readerled', [0.05, 0.012, 0.005], [dl - 0.3, 1.3, z0 - 0.132], b.mat('#e03131', { emissive: 1 }))))
  const readerPick = b.box('readerpick', [0.6, 0.9, 0.3], [dl - 0.3, 1.2, z0 - 0.2])
  readerPick.isVisible = false
  readerPick.isPickable = true
  readerPick.metadata = { badge: 'server', keep: true, noShadow: true }
  const doorPick = b.box('doorpick', [DOOR_W, DOOR_H, 0.3], [doorX, DOOR_H / 2, z0 - 0.2])
  doorPick.isVisible = false
  doorPick.isPickable = true
  doorPick.metadata = { badge: 'server', keep: true, noShadow: true }
  sign(b, 'srvsign', [0.9, 0.3], [doorX, 2.45, z0 - 0.105], 0, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#c92a2a'
    ctx.fillRect(0, 0, h, h)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    fitText(ctx, '!', h / 2, h / 2, h, h * 0.8, 900)
    ctx.fillStyle = '#22262b'
    ctx.textAlign = 'left'
    fitText(ctx, 'SALLE SERVEURS', h * 1.2, h * 0.34, w - h * 1.3, h * 0.32, 800)
    fitText(ctx, 'Accès réservé — badge Admin / Cyber', h * 1.2, h * 0.72, w - h * 1.3, h * 0.2, 500)
  })

  // Faux plancher technique
  const floor = noShadow(b.ground('raised', x1 - x0 - 0.2, z1 - z0 - 0.2, texturedMat(b, 'raised', { uScale: (x1 - x0) / 0.6, vScale: (z1 - z0) / 0.6 })))
  floor.position.set((x0 + x1) / 2 + 0.1, 0.012, (z0 + z1) / 2 + 0.1)

  // Baies : deux rangées face à face de part et d'autre de l'allée froide (z ≈ 10.5)
  const rackMat = b.mat(COL.serverRack, { specular: 0.25, gloss: 48 })
  const front = b.mat('#2a3038', { specular: 0.3, gloss: 48 })
  const on = b.mat(COL.led, { emissive: 1, specular: 0 })
  const amber = b.mat('#ffb020', { emissive: 1, specular: 0 })
  const off = b.mat(COL.ledOff, { specular: 0 })
  const leds: { mesh: Mesh; lit: typeof on; period: number; phase: number }[] = []
  const rng = seededRng(2024)
  const aisle = (z0 + z1) / 2 + 0.3
  let n = 0
  for (const side of [-1, 1]) {
    const row = new TransformNode('rackrow', b.scene)
    row.position.set(0, 0, aisle + side * 1.1)
    row.rotation.y = side < 0 ? 0 : Math.PI
    // Repère de la rangée : face avant vers +z (l'allée) pour side = -1
    for (let i = 0; i < 6; i++) {
      const x = 14.2 + i * 0.66
      const lx = side < 0 ? x : -x
      b.solid('rack', [0.62, 2.0, 1.0], [lx, 1.0, -0.5], rackMat, row)
      b.box('rackfront', [0.56, 1.9, 0.02], [lx, 1.0, 0.01], front, row)
      for (let s = 0; s < 12; s++) b.box('vent', [0.44, 0.012, 0.005], [lx - 0.03, 0.25 + s * 0.13, 0.023], '#14181d', row)
      for (let l = 0; l < 3; l++) {
        const lit = l === 1 && n % 5 === 2 ? amber : on
        const mesh = keepSeparate(b.box('led', [0.025, 0.025, 0.01], [lx + 0.23, 0.6 + l * 0.35, 0.025], lit, row))
        leds.push({ mesh, lit, period: 0.15 + rng() * 0.9, phase: rng() * 10 })
      }
      n++
    }
  }
  // Chemin de câbles au-dessus des baies
  for (const side of [-1, 1]) b.box('cabletray', [4.2, 0.08, 0.3], [15.85, 2.35, aisle + side * 1.6], '#9aa1a8')

  // Climatiseur de précision, extincteur, écran de supervision mural
  b.solid('crac', [0.9, 2.0, 0.8], [x1 - 0.6, 1.0, z1 - 0.6], b.mat('#e9ecef', { specular: 0.2 }))
  for (let s = 0; s < 8; s++) b.box('cracvent', [0.7, 0.02, 0.005], [x1 - 0.6, 0.3 + s * 0.2, z1 - 1.005], '#9aa1a8')
  b.cyl('extinguisher', { h: 0.55, d: 0.16 }, [x0 + 0.25, 0.28, z0 + 0.4], '#c92a2a')
  sign(b, 'srvmon', [1.2, 0.68], [x0 + 0.13, 1.7, (z0 + z1) / 2 + 2], -Math.PI / 2, (ctx, w, h) => {
    ctx.fillStyle = '#0e1418'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i === 3 ? '#ffb020' : '#2fb36a'
      ctx.fillRect(w * 0.05 + (i % 3) * w * 0.31, h * 0.1 + Math.floor(i / 3) * h * 0.45, w * 0.28, h * 0.38)
      ctx.fillStyle = '#0e1418'
      ctx.font = `700 ${Math.round(h * 0.1)}px Segoe UI, Arial`
      ctx.fillText(`SRV-0${i + 1}`, w * 0.08 + (i % 3) * w * 0.31, h * 0.25 + Math.floor(i / 3) * h * 0.45)
    }
  }, { emissive: 0.8 })

  // Animation
  let openness = 0
  return {
    animate(t: number) {
      for (const led of leds) {
        const blink = Math.sin((t + led.phase) / led.period) > -0.3
        const m = blink ? led.lit : off
        if (led.mesh.material !== m) led.mesh.material = m
      }
    },
    updateDoor(dt, px, pz, access) {
      const near = Math.hypot(px - doorX, pz - z0) < OPEN_DIST
      const target = near && access ? 1 : 0
      if (openness === target) return
      openness = target > openness ? Math.min(1, openness + dt * 2.2) : Math.max(0, openness - dt * 1.6)
      for (const p of doorParts) p.m.position.x = p.x + openness * (DOOR_W - 0.05)
      door.checkCollisions = openness < 0.9
      readerLed.material = b.mat(openness > 0 ? COL.led : '#e03131', { emissive: 1 })
    },
  }
}
