import { TransformNode } from '@/game/babylon'
import { seededRng } from '@/logic/random'
import { COL, noShadow, type Builder } from './builder'
import { BOOTH, ENTRANCE, KITCHEN, LOUNGE, SERVER_ROOM } from './layout'
import { OFFICE } from './office'
import { toWorld, type SeatRegistry } from './seats'
import { fitText, sign, type Sign } from './signs'
import { texturedMat } from './textures'

const rng = seededRng(77)
const W = OFFICE.width
const D = OFFICE.depth
const H = OFFICE.height

/** Plante en pot : pot tronconique, terre, feuillage en boules facettées. */
function plant(b: Builder, x: number, z: number, s = 1) {
  const p = new TransformNode('plant', b.scene)
  p.position.set(x, 0, z)
  p.scaling.set(s, s, s)
  b.cyl('pot', { h: 0.5, dTop: 0.5, dBottom: 0.38 }, [0, 0.25, 0], b.mat(COL.pot, { specular: 0.2 }), p).checkCollisions = true
  b.cyl('soil', { h: 0.02, d: 0.46 }, [0, 0.49, 0], COL.soil, p)
  b.cyl('trunk', { h: 0.6, d: 0.05, t: 6 }, [0, 0.8, 0], '#5c4330', p)
  const leaves = [b.mat(COL.plant, { specular: 0.15 }), b.mat(COL.plant2, { specular: 0.15 }), b.mat('#2f7347', { specular: 0.15 })]
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2
    const r = 0.08 + rng() * 0.2
    const leaf = b.sphere('leaf', 0.32 + rng() * 0.22, [Math.cos(a) * r, 0.85 + rng() * 0.7, Math.sin(a) * r], leaves[i % 3]!, p, 4)
    leaf.rotation.set(rng() * 3, rng() * 3, 0)
  }
}

/** Canapé trois places (repère local : assise tournée vers +z). Renvoie la hauteur d'assise. */
function sofa(b: Builder, x: number, z: number, rot: number, color = '#4a5a63') {
  const p = new TransformNode('sofa', b.scene)
  p.position.set(x, 0, z)
  p.rotation.y = rot
  const fabric = b.mat(color, { specular: 0.02 })
  const dark = b.mat('#3c4a52', { specular: 0.02 })
  b.solid('sbase', [2.5, 0.3, 0.95], [0, 0.25, 0], dark, p)
  b.box('sback', [2.5, 0.6, 0.22], [0, 0.7, -0.37], fabric, p)
  for (const sx of [-1.2, 1.2]) b.box('sarm', [0.22, 0.55, 0.95], [sx, 0.47, 0], dark, p)
  for (const sx of [-0.73, 0, 0.73]) b.box('cushion', [0.72, 0.14, 0.72], [sx, 0.47, 0.08], fabric, p)
  for (const sx of [-0.73, 0, 0.73]) {
    const c = b.box('backcushion', [0.68, 0.42, 0.14], [sx, 0.75, -0.2], fabric, p)
    c.rotation.x = -0.15
  }
  for (const sx of [-1.15, 1.15]) for (const sz of [-0.38, 0.38]) b.cyl('sfoot', { h: 0.1, d: 0.05, t: 8 }, [sx, 0.05, sz], COL.metal, p)
  return 0.54
}

/** Fontaine à eau avec bonbonne. */
function cooler(b: Builder, x: number, z: number) {
  const p = new TransformNode('cooler', b.scene)
  p.position.set(x, 0, z)
  b.solid('cbody', [0.34, 1.0, 0.34], [0, 0.5, 0], b.mat('#e9edf1', { specular: 0.3 }), p)
  b.cyl('bottle', { h: 0.45, d: 0.28 }, [0, 1.24, 0], b.mat('#8fc8ff', { alpha: 0.55, specular: 0.6, gloss: 96 }), p)
  b.box('tap', [0.06, 0.05, 0.05], [0, 0.78, -0.19], '#2b3340', p)
  b.box('tray', [0.22, 0.02, 0.1], [0, 0.6, -0.2], '#2b3340', p)
  return p
}

const BOOK_COLORS = ['#a8433a', '#2f6f4f', '#2b558e', '#c79a3b', '#6e4a7a', '#d8d2c4']

/** Étagère avec livres (repère local : ouverte vers -x). */
function shelf(b: Builder, x: number, z: number, rot = 0) {
  const p = new TransformNode('shelf', b.scene)
  p.position.set(x, 0, z)
  p.rotation.y = rot
  const wood = b.mat('#6b4a2d', { specular: 0.1 })
  b.solid('shelfback', [0.04, 2.1, 2.6], [0.17, 1.05, 0], wood, p)
  for (const sz of [-1.28, 1.28]) b.box('shelfside', [0.38, 2.1, 0.04], [0, 1.05, sz], wood, p)
  for (let i = 0; i < 4; i++) b.box('shelfboard', [0.38, 0.03, 2.56], [0, 0.05 + i * 0.66, 0], wood, p)
  for (let i = 0; i < 3; i++) {
    let zz = -1.2
    while (zz < 1.1) {
      const w = 0.04 + rng() * 0.05
      const h = 0.22 + rng() * 0.12
      if (rng() < 0.15) {
        zz += 0.15
        continue
      }
      b.box('book', [0.22, h, w], [0, 0.07 + i * 0.66 + h / 2, zz + w / 2], BOOK_COLORS[Math.floor(rng() * BOOK_COLORS.length)]!, p)
      zz += w + 0.005
    }
  }
}

/**
 * Cafétéria le long du mur est : plan de travail, crédence carrelée, évier, machine à café,
 * micro-ondes, frigo, placards hauts ; mange-debout avec 4 tabourets hauts (places assises).
 */
function kitchen(b: Builder, reg: SeatRegistry) {
  const cx = W / 2 - 0.36 // le long du mur est
  const z0 = KITCHEN.z0 + 0.4
  const z1 = KITCHEN.z1 - 1.6
  const len = z1 - z0
  const zm = (z0 + z1) / 2
  const front = b.mat('#f1f2f0', { specular: 0.15 })
  const top = b.mat('#3b3f44', { specular: 0.35, gloss: 64 })
  const steel = b.mat('#c3c8cd', { specular: 0.7, gloss: 96 })
  const dark = b.mat('#202327', { specular: 0.4 })

  b.solid('kbase', [0.62, 0.86, len], [cx, 0.45, zm], front)
  b.box('kplinth', [0.56, 0.1, len], [cx + 0.03, 0.05, zm], dark)
  b.box('ktop', [0.66, 0.04, len + 0.02], [cx - 0.01, 0.9, zm], top)
  for (let z = z0 + 0.6; z < z1; z += 0.6) b.box('kjoint', [0.005, 0.76, 0.01], [cx - 0.312, 0.48, z], '#c9ccd0')
  b.box('kpull', [0.02, 0.02, len - 0.2], [cx - 0.32, 0.8, zm], steel)
  // Crédence carrelée + placards hauts
  noShadow(b.box('splash', [0.02, 0.6, len], [W / 2 - 0.16, 1.22, zm], texturedMat(b, 'tile', { uScale: len / 0.6, vScale: 1 })))
  b.box('kupper', [0.36, 0.7, len], [W / 2 - 0.33, 1.95, zm], front)
  for (let z = z0 + 0.6; z < z1; z += 0.6) b.box('kujoint', [0.005, 0.66, 0.01], [W / 2 - 0.515, 1.95, z], '#c9ccd0')
  noShadow(b.box('underlight', [0.02, 0.01, len - 0.2], [W / 2 - 0.45, 1.595, zm], b.mat('#fff6e0', { emissive: 1 })))
  // Évier + robinet
  b.box('sink', [0.42, 0.02, 0.6], [cx, 0.915, zm - 1.2], steel)
  b.box('sinkhole', [0.36, 0.01, 0.5], [cx, 0.925, zm - 1.2], '#7d848b')
  b.cyl('tap', { h: 0.32, d: 0.03 }, [cx + 0.15, 1.08, zm - 1.2], steel)
  b.box('spout', [0.18, 0.025, 0.025], [cx + 0.07, 1.24, zm - 1.2], steel)
  // Machine à café, tasses, micro-ondes
  b.box('coffee', [0.36, 0.42, 0.3], [cx + 0.05, 1.13, zm + 1.6], dark)
  b.box('coffeefront', [0.01, 0.12, 0.2], [cx - 0.135, 1.25, zm + 1.6], b.mat('#ff9f1c', { emissive: 0.6 }))
  for (let i = 0; i < 4; i++) b.cyl('cup', { h: 0.08, d: 0.07, t: 10 }, [cx - 0.12, 0.96, zm + 2.0 + i * 0.1], '#ffffff')
  b.box('microwave', [0.4, 0.3, 0.5], [cx + 0.04, 1.07, zm + 0.4], '#2b2f34')
  b.box('mwdoor', [0.01, 0.22, 0.32], [cx - 0.165, 1.07, zm + 0.36], b.mat('#111417', { specular: 0.8 }))
  // Frigo américain en bout de cuisine
  b.solid('fridge', [0.72, 1.9, 0.8], [cx - 0.04, 0.95, z1 + 0.5], steel)
  b.box('fridgegap', [0.01, 1.85, 0.01], [cx - 0.405, 0.95, z1 + 0.5], '#7d848b')
  for (const s of [-1, 1]) b.box('fridgehandle', [0.03, 0.6, 0.03], [cx - 0.43, 1.15, z1 + 0.5 + s * 0.06], dark)
  // Poubelles de tri
  for (const [i, c] of ['#f0c419', '#2f9e44', '#3b5bdb'].entries())
    b.solid('bin', [0.3, 0.6, 0.3], [KITCHEN.x0 + 0.4 + i * 0.34, 0.3, KITCHEN.z1 - 0.3], c)

  // Mange-debout + tabourets hauts
  const tx = 16.3
  const tz = -11
  const TY = 1.05
  b.solid('hightop', [0.75, 0.04, 2.4], [tx, TY, tz], texturedMat(b, 'wood', { specular: 0.2, gloss: 48 }))
  b.box('hileg', [0.1, TY, 0.1], [tx, TY / 2, tz - 0.8], COL.metal)
  b.box('hileg', [0.1, TY, 0.1], [tx, TY / 2, tz + 0.8], COL.metal)
  b.box('hifoot', [0.6, 0.03, 2.0], [tx, 0.015, tz], COL.metal)
  const stoolTop = b.mat('#c79a3b', { specular: 0.2 })
  for (const sx of [-1, 1])
    for (const dz of [-0.6, 0.6]) {
      const x = tx + sx * 0.72
      const z = tz + dz
      b.cyl('stoolseat', { h: 0.05, d: 0.38 }, [x, 0.74, z], stoolTop)
      b.cyl('stoolpost', { h: 0.72, d: 0.05 }, [x, 0.36, z], COL.metal)
      b.cyl('stoolring', { h: 0.02, d: 0.34 }, [x, 0.28, z], COL.metal)
      b.cyl('stoolbase', { h: 0.02, d: 0.42 }, [x, 0.01, z], COL.metal)
      reg.addFacing('stool', 'Cafétéria', x, z, sx < 0 ? Math.PI / 2 : -Math.PI / 2, 0.765, { table: { y: TY, dist: 0.5 }, standDist: 0.7 })
    }
  // Suspensions au-dessus du mange-debout
  for (const dz of [-0.7, 0.7]) {
    noShadow(b.cyl('pcord', { h: 1.1, d: 0.01, t: 4 }, [tx, H - 0.55, tz + dz], '#333'))
    b.cyl('pshade', { h: 0.22, dTop: 0.08, dBottom: 0.34 }, [tx, H - 1.2, tz + dz], '#22262b')
    noShadow(b.cyl('pbulb', { h: 0.01, d: 0.3 }, [tx, H - 1.315, tz + dz], b.mat('#fff2cc', { emissive: 1 })))
  }
  cooler(b, KITCHEN.x0 + 0.4, -7.6)
  plant(b, KITCHEN.x0 + 0.4, -14.4, 1.1)
}

/** Espace détente : tapis, deux canapés face à face, table basse, babyfoot, étagère, lampadaire. */
function lounge(b: Builder, reg: SeatRegistry) {
  const cx = (LOUNGE.x0 + 9) / 2
  b.ground('rug', 6, 4.4, b.mat('#5f8f88', { specular: 0 })).position.set(cx, 0.012, 12.1)
  const sofas = [
    { z: 13.8, rot: Math.PI, color: '#4a5a63' },
    { z: 10.3, rot: 0, color: '#6a4f63' },
  ]
  for (const s of sofas) {
    const top = sofa(b, cx, s.z, s.rot, s.color)
    for (const lx of [-0.73, 0, 0.73]) {
      const [x, z] = toWorld(cx, s.z, s.rot, lx, 0.08)
      reg.addFacing('sofa', 'Espace détente', x, z, s.rot, top, { standDist: -0.8 })
    }
  }
  b.solid('ctable', [1.3, 0.04, 0.7], [cx, 0.42, 12.05], b.mat('#3a2a1e', { specular: 0.25, gloss: 64 }))
  for (const sx of [-0.6, 0.6]) b.box('ctleg', [0.04, 0.4, 0.6], [cx + sx, 0.2, 12.05], COL.metal)
  b.box('magazine', [0.21, 0.01, 0.28], [cx + 0.3, 0.445, 12.0], '#c76b3a').rotation.y = 0.3
  // Babyfoot
  const bx = 9.4
  const bz = 11.6
  b.solid('foosball', [0.75, 0.25, 1.2], [bx, 0.82, bz], texturedMat(b, 'wood', { tint: '#8a6a4a' }))
  noShadow(b.box('pitch', [0.68, 0.005, 1.12], [bx, 0.95, bz], b.mat('#2f9e44')))
  for (const s of [-1, 1]) for (const dz of [-0.45, 0.45]) b.box('fleg', [0.08, 0.7, 0.08], [bx + s * 0.3, 0.35, bz + dz], '#3a2a1e')
  for (let i = 0; i < 8; i++) b.cyl('rod', { h: 1.3, d: 0.016, t: 6 }, [bx, 1.0, bz - 0.5 + i * 0.143], COL.alu).rotation.z = Math.PI / 2
  shelf(b, LOUNGE.x0 + 0.45, 12.2, Math.PI)
  // Lampadaire
  b.cyl('lampbase', { h: 0.03, d: 0.32 }, [8.2, 0.015, 14.2], COL.metal)
  b.cyl('lamppole', { h: 1.6, d: 0.03 }, [8.2, 0.8, 14.2], COL.metal)
  b.cyl('lampshade', { h: 0.3, dTop: 0.3, dBottom: 0.42 }, [8.2, 1.65, 14.2], b.mat('#f4efe4', { emissive: 0.5 }))
  plant(b, 10.4, 14.3, 1.2)
  plant(b, LOUNGE.x0 + 0.5, 9.3, 0.9)
}

/** Cabine téléphonique acoustique : on s'y isole pour un appel ou pour travailler sur son portable. */
function booth(b: Builder, reg: SeatRegistry) {
  const { x, z } = BOOTH
  const p = new TransformNode('booth', b.scene)
  p.position.set(x, 0, z)
  const shell = texturedMat(b, 'felt', { tint: '#5e7f86' })
  const glass = b.mat(COL.glass, { alpha: 0.22, specular: 0.7, gloss: 160 })
  const BW = 1.3
  const BD = 1.3
  const BH = 2.3
  b.solid('bback', [BW, BH, 0.08], [0, BH / 2, BD / 2], shell, p)
  for (const s of [-1, 1]) b.solid('bside', [0.08, BH, BD], [s * BW / 2, BH / 2, 0], shell, p)
  b.box('broof', [BW + 0.08, 0.08, BD + 0.08], [0, BH, 0], shell, p)
  noShadow(b.solid('bglass', [0.3, BH - 0.1, 0.03], [-BW / 2 + 0.19, BH / 2, -BD / 2], glass, p))
  b.box('bframe', [BW, 0.06, 0.08], [0, BH - 0.03, -BD / 2], '#2b2f34', p)
  noShadow(b.box('blight', [0.6, 0.01, 0.6], [0, BH - 0.045, 0], b.mat('#ffffff', { emissive: 1 }), p))
  // Tablette et tabouret
  const shelfY = 1.0
  b.box('bshelf', [BW - 0.2, 0.04, 0.35], [0, shelfY, BD / 2 - 0.22], texturedMat(b, 'wood'), p)
  b.cyl('bstool', { h: 0.06, d: 0.36 }, [0, 0.62, 0.05], '#c79a3b', p)
  b.cyl('bstoolpost', { h: 0.6, d: 0.05 }, [0, 0.3, 0.05], COL.metal, p)
  reg.addFacing('booth', 'Cabine téléphonique', x, z + 0.05, 0, 0.65, { table: { y: shelfY, dist: 0.4 }, standDist: 1.1 })
}

/** Hall d'entrée : porte vitrée double, logo, casiers, porte-manteau, palier des ascenseurs. */
function entrance(b: Builder) {
  const ez = ENTRANCE.z
  const ew = ENTRANCE.width
  const glass = b.mat('#cfe3f2', { alpha: 0.25, specular: 0.9, gloss: 200 })
  const alu = b.mat('#5d646c', { specular: 0.4, gloss: 64 })
  for (const s of [-1, 1]) {
    noShadow(b.solid('edoor', [0.04, 2.25, ew / 2 - 0.04], [W / 2, 1.125, ez + (s * ew) / 4], glass))
    b.box('edoorframe', [0.08, 2.3, 0.06], [W / 2, 1.15, ez + s * (ew / 2 - 0.03)], alu)
    b.box('edoorbar', [0.06, 0.04, 0.6], [W / 2 - 0.08, 1.05, ez + s * 0.4], alu)
  }
  b.box('edoormid', [0.08, 2.3, 0.04], [W / 2, 1.15, ez], alu)
  // Palier extérieur (on ne sort pas : décor vu à travers la porte)
  const out = noShadow(b.ground('landing', 4, 6, b.mat('#8f9399')))
  out.position.set(W / 2 + 2, 0.001, ez)
  sign(b, 'lifts', [5, 3], [W / 2 + 3.6, 1.5, ez], Math.PI / 2, (ctx, w, h) => {
    ctx.fillStyle = '#d9d6cf'
    ctx.fillRect(0, 0, w, h)
    for (const dx of [0.18, 0.58]) {
      ctx.fillStyle = '#a7adb3'
      ctx.fillRect(w * dx, h * 0.12, w * 0.24, h * 0.88)
      ctx.fillStyle = '#8d9399'
      ctx.fillRect(w * (dx + 0.119), h * 0.12, w * 0.004, h * 0.88)
    }
    ctx.fillStyle = '#22262b'
    ctx.textAlign = 'center'
    fitText(ctx, 'Ascenseurs', w / 2, h * 0.08, w * 0.5, h * 0.06)
  }, { ppm: 80 })

  // Logo de l'entreprise sur la cloison de la salle serveurs, face au hall
  const z = SERVER_ROOM.z0 - 0.105
  sign(b, 'logo', [2.6, 0.7], [18.4, 1.95, z], 0, (ctx, w, h) => {
    ctx.fillStyle = '#12b5a6'
    ctx.fillRect(0, h * 0.15, h * 0.7, h * 0.7)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    fitText(ctx, 'T', h * 0.35, h * 0.52, h * 0.6, h * 0.55, 900)
    ctx.fillStyle = '#22262b'
    ctx.textAlign = 'left'
    fitText(ctx, 'TechCorp', h * 0.9, h * 0.45, w - h, h * 0.62, 800, 'Segoe UI, Arial, sans-serif')
    ctx.fillStyle = '#5c6670'
    fitText(ctx, 'Services numériques', h * 0.92, h * 0.85, w - h, h * 0.16, 500)
  }, { alpha: true, ppm: 200 })

  // Casiers le long du mur est, au sud de la porte
  const lx = W / 2 - 0.3
  const body = b.mat('#c9ced3', { specular: 0.3, gloss: 48 })
  const doorCols = ['#12b5a6', '#e7ebef']
  b.solid('lockers', [0.45, 1.9, 3.2], [lx, 0.95, -3.6], body)
  for (let i = 0; i < 8; i++)
    for (let r = 0; r < 3; r++) {
      const zz = -5.2 + i * 0.4
      b.box('lockerdoor', [0.01, 0.58, 0.37], [lx - 0.23, 0.35 + r * 0.62, zz + 0.2], doorCols[(i + r) % 2]!)
      b.box('lockerlock', [0.015, 0.04, 0.04], [lx - 0.24, 0.45 + r * 0.62, zz + 0.34], '#30363c')
    }
  // Porte-manteau et banc
  b.cyl('coatpole', { h: 1.75, d: 0.04 }, [W / 2 - 0.5, 0.875, 4.6], COL.metal)
  b.cyl('coatbase', { h: 0.03, d: 0.4 }, [W / 2 - 0.5, 0.015, 4.6], COL.metal)
  b.capsule('coat', 0.14, 0.8, [W / 2 - 0.5, 1.3, 4.75], '#3b4a5e')
  b.solid('bench', [0.4, 0.45, 1.4], [W / 2 - 0.4, 0.225, 3.4], texturedMat(b, 'wood'))
  plant(b, W / 2 - 0.5, -0.4, 1.1)
}

/** Tableau kanban physique (post-it) sur pied. */
function kanban(b: Builder, x: number, z: number, rot: number) {
  const p = new TransformNode('kanban', b.scene)
  p.position.set(x, 0, z)
  p.rotation.y = rot
  b.box('kbframe', [2.2, 1.25, 0.04], [0, 1.45, 0], COL.alu, p)
  for (const s of [-1, 1]) {
    b.box('kbleg', [0.04, 2.1, 0.04], [s * 1.05, 1.05, 0], COL.alu, p)
    b.box('kbfoot', [0.06, 0.04, 0.6], [s * 1.05, 0.02, 0], COL.alu, p)
  }
  sign(b, 'kanban', [2.12, 1.17], [0, 1.45, -0.025], 0, (ctx, w, h) => {
    ctx.fillStyle = '#fbfbfa'
    ctx.fillRect(0, 0, w, h)
    const cols = ['À faire', 'En cours', 'En test', 'Fait']
    const cw = w / cols.length
    ctx.strokeStyle = '#3b4149'
    ctx.lineWidth = 3
    const notes = ['#ffe066', '#ffa8a8', '#a5d8ff', '#b2f2bb']
    const r = seededRng(5)
    cols.forEach((c, i) => {
      if (i) {
        ctx.beginPath()
        ctx.moveTo(i * cw, h * 0.04)
        ctx.lineTo(i * cw, h * 0.96)
        ctx.stroke()
      }
      ctx.fillStyle = '#22262b'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      fitText(ctx, c, i * cw + cw / 2, h * 0.04, cw * 0.9, h * 0.08)
      const count = [5, 3, 2, 4][i]!
      for (let k = 0; k < count; k++) {
        const nx = i * cw + cw * (0.1 + (k % 2) * 0.43)
        const ny = h * (0.18 + Math.floor(k / 2) * 0.26)
        ctx.save()
        ctx.translate(nx + cw * 0.19, ny + h * 0.1)
        ctx.rotate((r() - 0.5) * 0.12)
        ctx.fillStyle = notes[Math.floor(r() * notes.length)]!
        ctx.fillRect(-cw * 0.19, -h * 0.1, cw * 0.38, h * 0.2)
        ctx.fillStyle = 'rgba(0,0,0,0.55)'
        ctx.font = `600 ${Math.round(h * 0.045)}px Segoe UI, Arial`
        ctx.fillText(`TS-${30 + i * 5 + k}`, 0, -h * 0.06)
        ctx.restore()
      }
    })
  }, { parent: p, ppm: 220 })
}

/** Imprimante multifonction. */
function printer(b: Builder, x: number, z: number) {
  const p = new TransformNode('printer', b.scene)
  p.position.set(x, 0, z)
  const body = b.mat('#e9ebee', { specular: 0.2 })
  b.solid('mfp', [0.65, 1.0, 0.65], [0, 0.5, 0], body, p)
  b.box('mfptop', [0.6, 0.12, 0.6], [0, 1.08, 0], '#d4d8dc', p)
  b.box('mfppanel', [0.25, 0.04, 0.12], [-0.2, 1.06, -0.3], '#22262b', p)
  for (let i = 0; i < 3; i++) b.box('mfptray', [0.005, 0.01, 0.5], [-0.326, 0.2 + i * 0.22, 0], '#9aa1a8', p)
  b.box('mfppaper', [0.3, 0.02, 0.4], [0, 0.94, -0.05], '#ffffff', p)
}

/** Dessin d'une horloge murale à aiguilles. */
export function drawClock(minutes: number) {
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const r = Math.min(w, h) / 2 - 4
    const c = w / 2
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(c, c, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.lineWidth = r * 0.08
    ctx.strokeStyle = '#22262b'
    ctx.stroke()
    ctx.lineWidth = r * 0.04
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(c + Math.sin(a) * r * 0.78, c - Math.cos(a) * r * 0.78)
      ctx.lineTo(c + Math.sin(a) * r * 0.9, c - Math.cos(a) * r * 0.9)
      ctx.stroke()
    }
    const hand = (a: number, len: number, wd: number) => {
      ctx.lineWidth = wd
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(c, c)
      ctx.lineTo(c + Math.sin(a) * len, c - Math.cos(a) * len)
      ctx.stroke()
    }
    hand((((minutes / 60) % 12) / 12) * Math.PI * 2, r * 0.5, r * 0.07)
    hand(((minutes % 60) / 60) * Math.PI * 2, r * 0.75, r * 0.045)
    ctx.fillStyle = '#12b5a6'
    ctx.beginPath()
    ctx.arc(c, c, r * 0.06, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Affiche encadrée avec passe-partout. */
function poster(b: Builder, x: number, z: number, rot: number, color: string) {
  const p = new TransformNode('poster', b.scene)
  p.position.set(x, 1.75, z)
  p.rotation.y = rot
  b.box('frame', [1.3, 0.92, 0.03], [0, 0, 0], '#2b2520', p)
  b.box('mat', [1.2, 0.82, 0.01], [0, 0, -0.018], '#f2efe8', p)
  b.box('art', [1.0, 0.62, 0.01], [0, 0, -0.022], b.mat(color, { specular: 0.3 }), p)
}

/** Tout le mobilier hors postes et salles. Renvoie l'horloge murale (mise à l'heure du jeu). */
export function buildDecor(b: Builder, reg: SeatRegistry): { clock: Sign } {
  kitchen(b, reg)
  lounge(b, reg)
  booth(b, reg)
  entrance(b)
  kanban(b, 9.6, -2.2, Math.PI / 2)
  printer(b, 9.8, 2.4)
  b.solid('paperbin', [0.4, 0.5, 0.4], [9.8, 0.25, 3.3], '#3b5bdb')

  // Horloge sur la cloison de la salle serveurs, visible depuis l'open space
  b.cyl('clockrim', { h: 0.04, d: 0.5 }, [SERVER_ROOM.x0 - 0.12, 2.3, 9.5], COL.metal).rotation.z = Math.PI / 2
  const clock = sign(b, 'clock', [0.46, 0.46], [SERVER_ROOM.x0 - 0.145, 2.3, 9.5], Math.PI / 2, drawClock(9 * 60), {
    alpha: true, ppm: 400, dynamic: true,
  })

  // Plantes : angles vitrés, allées
  plant(b, -W / 2 + 0.8, -D / 2 + 0.8, 1.25)
  plant(b, -W / 2 + 0.8, 7.8, 1.1)
  plant(b, 11.2, -D / 2 + 0.8, 1.2)
  plant(b, -3.25, -13.6, 0.9)
  plant(b, -10.75, -13.6, 0.9)
  plant(b, 4, 7.6, 0.8)
  for (const [x, z] of [[-11.2, 0.9], [-3.8, 0.9], [3.6, -6]] as const) plant(b, x, z, 0.75)
  poster(b, 5, D / 2 - 0.17, 0, '#2f7f7a')
  poster(b, 0.5, D / 2 - 0.17, 0, '#c76b3a')
  return { clock }
}
