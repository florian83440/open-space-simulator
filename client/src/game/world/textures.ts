import { Color3, DynamicTexture, Material, RawTexture, StandardMaterial, Texture } from '@/game/babylon'
import { seededRng, type Rng } from '@/logic/random'
import type { Builder } from './builder'

// Textures procédurales dessinées sur canvas : aucun fichier image à charger, rendu identique
// d'une machine à l'autre (graine fixe). Chaque type est dessiné une seule fois ; ses variantes
// (répétition, teinte…) partagent la même texture GPU. Les surfaces en relief reçoivent en plus une
// carte de normales calculée à partir du dessin (joints creusés, fibres, veinage) : une lecture de
// texture de plus par pixel, sans géométrie supplémentaire.

type Draw = (ctx: CanvasRenderingContext2D, size: number, rng: Rng) => void

interface TexturedOptions {
  /** Répétitions du motif sur la surface (en dalles, en mètres… selon le type). */
  uScale?: number
  vScale?: number
  specular?: number
  gloss?: number
  /** Part auto-éclairée (surfaces que la lumière directe n'atteint pas, comme le plafond). */
  emissive?: number
  /** Non éclairé : la texture est affichée telle quelle (vue extérieure). */
  unlit?: boolean
  /** Teinte multipliée à la texture (feutre coloré…). */
  tint?: string
}

function speckle(ctx: CanvasRenderingContext2D, s: number, rng: Rng, count: number, light: string, dark: string, alpha: number) {
  ctx.globalAlpha = alpha
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = rng() < 0.5 ? light : dark
    ctx.fillRect(Math.floor(rng() * s), Math.floor(rng() * s), 1 + Math.floor(rng() * 2), 1 + Math.floor(rng() * 2))
  }
  ctx.globalAlpha = 1
}

/** Taches douces (marbrure, nuances d'une dalle à l'autre), raccordées sur les bords. */
function mottle(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rng: Rng, n: number, col: string, alpha: number) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  for (let i = 0; i < n; i++) {
    const cx = x + rng() * w
    const cy = y + rng() * h
    const r = (0.08 + rng() * 0.25) * Math.max(w, h)
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, col)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalAlpha = alpha * (0.4 + rng() * 0.6)
    ctx.fillStyle = g
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  }
  ctx.restore()
}

/** Moquette en dalles de 50 cm posées à quart de tour (la texture couvre 2 m : 4 × 4 dalles). */
const carpet: Draw = (ctx, s, rng) => {
  ctx.fillStyle = '#8a8f96'
  ctx.fillRect(0, 0, s, s)
  const n = 4
  const t = s / n
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = i * t
      const y = j * t
      // Chaque dalle a sa nuance (bains de teinture) et le sens de ses fibres alterne.
      const v = Math.round((rng() - 0.5) * 10)
      ctx.fillStyle = `rgb(${138 + v},${143 + v},${150 + v})`
      ctx.fillRect(x, y, t, t)
      const across = (i + j) % 2 === 0
      ctx.globalAlpha = 0.22
      for (let k = 0; k < t * 6; k++) {
        ctx.fillStyle = rng() < 0.5 ? '#a9aeb4' : '#666b72'
        const len = 2 + rng() * 4
        const px = x + rng() * t
        const py = y + rng() * t
        if (across) ctx.fillRect(px, py, len, 1)
        else ctx.fillRect(px, py, 1, len)
      }
      ctx.globalAlpha = 1
    }
  speckle(ctx, s, rng, s * 22, '#a3a8ae', '#6c7178', 0.45)
  // Joints entre dalles (pas de rayures fines, qui créent du moiré au loin).
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'
  ctx.lineWidth = 1.5
  for (let k = 0; k <= n; k++) {
    ctx.beginPath()
    ctx.moveTo(k * t, 0)
    ctx.lineTo(k * t, s)
    ctx.moveTo(0, k * t)
    ctx.lineTo(s, k * t)
    ctx.stroke()
  }
}

/** Sol vinyle clair façon pierre, dalles de 60 cm (la texture couvre 2 × 2 dalles). */
const vinyl: Draw = (ctx, s, rng) => {
  const t = s / 2
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      const v = Math.round((rng() - 0.5) * 8)
      ctx.fillStyle = `rgb(${201 + v},${204 + v},${208 + v})`
      ctx.fillRect(i * t, j * t, t, t)
      mottle(ctx, i * t, j * t, t, t, rng, 8, 'rgba(170,175,182,1)', 0.08)
      mottle(ctx, i * t, j * t, t, t, rng, 5, 'rgba(235,237,240,1)', 0.12)
    }
  speckle(ctx, s, rng, s * 14, '#dcdee1', '#aeb2b7', 0.45)
  ctx.strokeStyle = 'rgba(60,64,70,0.35)'
  ctx.lineWidth = 2
  for (let k = 0; k <= 2; k++) {
    ctx.beginPath()
    ctx.moveTo(k * t, 0)
    ctx.lineTo(k * t, s)
    ctx.moveTo(0, k * t)
    ctx.lineTo(s, k * t)
    ctx.stroke()
  }
}

/** Placage chêne (plateaux de bureau, table de réunion) : veinage long, pores, nuances de lames. */
const wood: Draw = (ctx, s, rng) => {
  const g = ctx.createLinearGradient(0, 0, 0, s)
  g.addColorStop(0, '#bf9262')
  g.addColorStop(0.35, '#b3855499')
  g.addColorStop(0.5, '#c29667')
  g.addColorStop(0.8, '#b0824f')
  g.addColorStop(1, '#bf9262')
  ctx.fillStyle = '#b8895a'
  ctx.fillRect(0, 0, s, s)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  // Veines : courbes longues et ondulées, raccordées sur la largeur (fréquences entières).
  for (let i = 0; i < 150; i++) {
    const y = rng() * s
    const amp = 1 + rng() * 5
    const f = (2 * Math.PI * (1 + Math.floor(rng() * 3))) / s
    const ph = rng() * 6.28
    const dark = rng() < 0.65
    ctx.strokeStyle = dark ? `rgba(95,58,26,${0.1 + rng() * 0.18})` : `rgba(255,232,195,${0.08 + rng() * 0.1})`
    ctx.lineWidth = 0.5 + rng() * (dark ? 2.2 : 1.4)
    ctx.beginPath()
    for (let x = 0; x <= s; x += 4) {
      const yy = y + Math.sin(x * f + ph) * amp + Math.sin(x * f * 3 + ph * 2) * amp * 0.25
      if (x === 0) ctx.moveTo(x, yy)
      else ctx.lineTo(x, yy)
    }
    ctx.stroke()
  }
  // Pores : petits tirets sombres dans le sens du fil.
  ctx.fillStyle = 'rgba(70,40,15,0.3)'
  for (let i = 0; i < s * 6; i++) ctx.fillRect(rng() * s, rng() * s, 2 + rng() * 5, 1)
}

/** Dalle de faux plafond 60×60 en fibre minérale, ossature en T (la texture couvre 2 × 2 dalles). */
const ceiling: Draw = (ctx, s, rng) => {
  const t = s / 2
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      const v = Math.round((rng() - 0.5) * 6)
      ctx.fillStyle = `rgb(${239 + v},${238 + v},${234 + v})`
      ctx.fillRect(i * t, j * t, t, t)
    }
  // Fissures et piqûres de la fibre minérale.
  ctx.fillStyle = 'rgba(150,148,140,0.55)'
  for (let i = 0; i < s * 3; i++) {
    const w = 1 + rng() * 3
    if (rng() < 0.5) ctx.fillRect(rng() * s, rng() * s, w, 1)
    else ctx.fillRect(rng() * s, rng() * s, 1, w)
  }
  speckle(ctx, s, rng, s * 6, '#d6d4cf', '#c4c2bc', 0.6)
  // Ossature : profil clair bordé d'une ombre (la dalle est en retrait).
  for (let k = 0; k <= 2; k++) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)'
    ctx.fillRect(k * t - 4, 0, 8, s)
    ctx.fillRect(0, k * t - 4, s, 8)
    ctx.fillStyle = '#f7f7f5'
    ctx.fillRect(k * t - 2, 0, 4, s)
    ctx.fillRect(0, k * t - 2, s, 4)
  }
}

/** Peinture murale mate (léger grain). */
const paint: Draw = (ctx, s, rng) => {
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, s, s)
  speckle(ctx, s, rng, s * 10, '#f4f4f4', '#e8e8e8', 0.5)
}

/** Faïence de crédence (carreaux métro 7,5 × 15), légèrement bombés. */
const tile: Draw = (ctx, s, rng) => {
  ctx.fillStyle = '#9a9ea2'
  ctx.fillRect(0, 0, s, s)
  const h = s / 8
  const w = s / 2
  for (let r = 0; r < 8; r++) {
    const off = r % 2 ? s / 4 : 0
    for (let x = off - w; x < s; x += w) {
      const v = Math.round((rng() - 0.5) * 6)
      const g = ctx.createLinearGradient(0, r * h, 0, r * h + h)
      g.addColorStop(0, `rgb(${236 + v},${237 + v},${235 + v})`)
      g.addColorStop(0.5, `rgb(${246 + v},${247 + v},${245 + v})`)
      g.addColorStop(1, `rgb(${232 + v},${233 + v},${231 + v})`)
      ctx.fillStyle = g
      ctx.fillRect(x + 1.5, r * h + 1.5, w - 3, h - 3)
    }
  }
}

/** Faux plancher technique de salle serveurs (dalles 60 cm, une sur deux perforée ; 2 × 2 dalles). */
const raised: Draw = (ctx, s, rng) => {
  ctx.fillStyle = '#b9bec4'
  ctx.fillRect(0, 0, s, s)
  speckle(ctx, s, rng, s * 8, '#c8ccd1', '#a7acb2', 0.6)
  const t = s / 2
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      if ((i + j) % 2) continue
      ctx.fillStyle = 'rgba(45,50,55,0.55)'
      for (let y = 24; y < t - 20; y += 14) for (let x = 24; x < t - 20; x += 14) ctx.fillRect(i * t + x, j * t + y, 5, 5)
    }
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'
  ctx.lineWidth = 4
  for (let k = 0; k <= 2; k++) {
    ctx.beginPath()
    ctx.moveTo(k * t, 0)
    ctx.lineTo(k * t, s)
    ctx.moveTo(0, k * t)
    ctx.lineTo(s, k * t)
    ctx.stroke()
  }
}

/** Feutre acoustique (cloisonnettes, panneaux muraux). */
const felt: Draw = (ctx, s, rng) => {
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, s, s)
  mottle(ctx, 0, 0, s, s, rng, 10, 'rgba(110,110,110,1)', 0.3)
  speckle(ctx, s, rng, s * 60, '#999999', '#6a6a6a', 0.5)
}

/** Tissu tissé (assises, canapés) : trame serrée, clair pour que la teinte donne la couleur. */
const fabric: Draw = (ctx, s, rng) => {
  ctx.fillStyle = '#d4d4d4'
  ctx.fillRect(0, 0, s, s)
  const c = 4
  for (let y = 0; y < s; y += c)
    for (let x = 0; x < s; x += c) {
      const warp = ((x + y) / c) % 2 === 0
      const v = Math.round((rng() - 0.5) * 22)
      const base = warp ? 222 : 196
      ctx.fillStyle = `rgb(${base + v},${base + v},${base + v})`
      if (warp) ctx.fillRect(x, y + 0.5, c, c - 1)
      else ctx.fillRect(x + 0.5, y, c - 1, c)
    }
  speckle(ctx, s, rng, s * 8, '#ececec', '#a8a8a8', 0.35)
}

/** Vue sur la ville depuis un étage élevé : ciel, immeubles éclairés, brume au sol. */
const skyline: Draw = (ctx, s, rng) => {
  const g = ctx.createLinearGradient(0, 0, 0, s)
  g.addColorStop(0, '#7fb3e6')
  g.addColorStop(0.45, '#cfe4f5')
  g.addColorStop(0.62, '#e9eef1')
  g.addColorStop(1, '#9aa3ab')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  // Nuages
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  for (let i = 0; i < 14; i++) {
    const x = rng() * s
    const y = 20 + rng() * s * 0.3
    for (let k = 0; k < 5; k++) {
      ctx.beginPath()
      ctx.ellipse(x + k * 14, y + rng() * 6, 22 + rng() * 18, 7 + rng() * 5, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  // Trois plans d'immeubles, du plus lointain (clair) au plus proche (sombre)
  const layers = [
    { base: 0.62, hmin: 0.04, hmax: 0.16, col: [160, 176, 192], win: 0 },
    { base: 0.7, hmin: 0.08, hmax: 0.3, col: [118, 132, 148], win: 0.25 },
    { base: 0.82, hmin: 0.12, hmax: 0.42, col: [78, 88, 100], win: 0.45 },
  ]
  for (const L of layers) {
    let x = -10
    while (x < s) {
      const w = 18 + rng() * 46
      const h = (L.hmin + rng() * (L.hmax - L.hmin)) * s
      const top = L.base * s - h
      const v = (rng() - 0.5) * 18
      ctx.fillStyle = `rgb(${L.col[0] + v},${L.col[1] + v},${L.col[2] + v})`
      ctx.fillRect(x, top, w, s - top)
      if (L.win)
        for (let wy = top + 5; wy < s; wy += 7)
          for (let wx = x + 3; wx < x + w - 4; wx += 6)
            if (rng() < L.win) {
              ctx.fillStyle = rng() < 0.75 ? 'rgba(210,230,245,0.55)' : 'rgba(255,236,180,0.7)'
              ctx.fillRect(wx, wy, 3, 3)
            }
      x += w + rng() * 6
    }
  }
  // Brume de la ville au loin
  const haze = ctx.createLinearGradient(0, s * 0.55, 0, s)
  haze.addColorStop(0, 'rgba(220,228,235,0)')
  haze.addColorStop(1, 'rgba(200,208,215,0.55)')
  ctx.fillStyle = haze
  ctx.fillRect(0, s * 0.55, s, s * 0.45)
}

/** Écran allumé : fenêtres d'applis sur fond de bureau (vu de loin, pas de texte lisible). */
const screen: Draw = (ctx, s, rng) => {
  const g = ctx.createLinearGradient(0, 0, s, s)
  g.addColorStop(0, '#0b2a5e')
  g.addColorStop(1, '#2aa0d8')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  ctx.fillStyle = '#f3f5f9'
  ctx.fillRect(s * 0.06, s * 0.08, s * 0.88, s * 0.78)
  ctx.fillStyle = '#e7ebf2'
  ctx.fillRect(s * 0.06, s * 0.08, s * 0.88, s * 0.07)
  ctx.fillStyle = '#dfe5ee'
  ctx.fillRect(s * 0.06, s * 0.15, s * 0.2, s * 0.71)
  for (let y = s * 0.2; y < s * 0.82; y += s * 0.045) {
    ctx.fillStyle = rng() < 0.2 ? '#12b5a6' : '#9aa6b8'
    ctx.fillRect(s * 0.3, y, s * (0.15 + rng() * 0.45), s * 0.018)
  }
  ctx.fillStyle = '#1b2430'
  ctx.fillRect(0, s * 0.92, s, s * 0.08)
}

/**
 * Contour d'une feuille, base en bas au centre, pointe en haut. `round` : largeur relative du
 * limbe vers la base (ovale) ou constante (lame).
 */
function leafPath(ctx: CanvasRenderingContext2D, s: number, round: number) {
  const m = s * 0.03
  ctx.beginPath()
  ctx.moveTo(s / 2, s - m)
  ctx.bezierCurveTo(s * (0.5 - 0.5 * round), s * 0.85, -s * 0.02, s * 0.45, s / 2, m)
  ctx.bezierCurveTo(s * 1.02, s * 0.45, s * (0.5 + 0.5 * round), s * 0.85, s / 2, s - m)
  ctx.closePath()
}

/** Feuille ovale (ficus, caoutchouc) : dégradé, nervure centrale et nervures secondaires, fond transparent. */
const leaf: Draw = (ctx, s, rng) => {
  ctx.clearRect(0, 0, s, s)
  ctx.save()
  leafPath(ctx, s, 0.9)
  ctx.clip()
  const g = ctx.createLinearGradient(0, 0, s, 0)
  g.addColorStop(0, '#2e6a3a')
  g.addColorStop(0.5, '#4f9a55')
  g.addColorStop(1, '#2b6436')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  const shine = ctx.createLinearGradient(0, s, 0, 0)
  shine.addColorStop(0, 'rgba(20,50,25,0.35)')
  shine.addColorStop(0.6, 'rgba(255,255,255,0)')
  shine.addColorStop(1, 'rgba(190,230,150,0.18)')
  ctx.fillStyle = shine
  ctx.fillRect(0, 0, s, s)
  ctx.strokeStyle = 'rgba(205,235,170,0.55)'
  ctx.lineWidth = s * 0.018
  ctx.beginPath()
  ctx.moveTo(s / 2, s)
  ctx.lineTo(s / 2, s * 0.06)
  ctx.stroke()
  ctx.lineWidth = s * 0.007
  ctx.strokeStyle = 'rgba(190,225,160,0.35)'
  for (let y = s * 0.85; y > s * 0.15; y -= s * 0.09) {
    for (const d of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(s / 2, y)
      ctx.quadraticCurveTo(s / 2 + d * s * 0.18, y - s * 0.05, s / 2 + d * s * 0.42, y - s * 0.14)
      ctx.stroke()
    }
  }
  speckle(ctx, s, rng, s * 4, '#6fb46a', '#1f4a28', 0.15)
  ctx.restore()
  // Liseré plus clair sur le bord du limbe
  leafPath(ctx, s, 0.9)
  ctx.strokeStyle = 'rgba(120,170,90,0.5)'
  ctx.lineWidth = s * 0.012
  ctx.stroke()
}

/** Feuille en lame (dracaena, sansevieria) : longues nervures parallèles et bandes panachées. */
const blade: Draw = (ctx, s, rng) => {
  ctx.clearRect(0, 0, s, s)
  ctx.save()
  leafPath(ctx, s, 1.6)
  ctx.clip()
  ctx.fillStyle = '#3d7d43'
  ctx.fillRect(0, 0, s, s)
  // Bandes transversales irrégulières (panachure)
  for (let y = 0; y < s; y += 6 + rng() * 10) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(25,60,30,0.35)' : 'rgba(150,200,120,0.22)'
    ctx.beginPath()
    ctx.ellipse(s / 2, y, s * 0.5, 2 + rng() * 4, (rng() - 0.5) * 0.3, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let x = s * 0.1; x < s * 0.9; x += s * 0.05) {
    ctx.strokeStyle = `rgba(20,50,25,${0.12 + rng() * 0.12})`
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, s)
    ctx.quadraticCurveTo(x, s * 0.3, s / 2, 0)
    ctx.stroke()
  }
  // Bords jaunes (sansevieria « laurentii ») légers
  ctx.restore()
  leafPath(ctx, s, 1.6)
  ctx.strokeStyle = 'rgba(214,200,110,0.75)'
  ctx.lineWidth = s * 0.05
  ctx.stroke()
}

/** Terreau : grains et petits cailloux. */
const soil: Draw = (ctx, s, rng) => {
  ctx.fillStyle = '#3e2c1f'
  ctx.fillRect(0, 0, s, s)
  mottle(ctx, 0, 0, s, s, rng, 14, '#2a1c12', 0.6)
  speckle(ctx, s, rng, s * 30, '#6a5241', '#1d130c', 0.6)
  for (let i = 0; i < 40; i++) {
    const v = 140 + Math.floor(rng() * 60)
    ctx.fillStyle = `rgb(${v},${v - 8},${v - 20})`
    ctx.beginPath()
    ctx.ellipse(rng() * s, rng() * s, 2 + rng() * 3, 1.5 + rng() * 2, rng() * 3, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Clavier vu de dessus (azerty sans marque) : touches en rangées, pavé numérique. */
const keyboard: Draw = (ctx, s) => {
  ctx.fillStyle = '#1c1f23'
  ctx.fillRect(0, 0, s, s)
  // Texture étirée sur 44 × 14 cm : on dessine dans une grille de 22 × 7 unités.
  const ux = s / 22.5
  const uy = s / 6.6
  const key = (x: number, y: number, w: number, h = 1) => {
    ctx.fillStyle = '#3a3f46'
    ctx.fillRect(x * ux + 1.5, y * uy + 2, w * ux - 3, h * uy - 4)
    ctx.fillStyle = '#454b53'
    ctx.fillRect(x * ux + 2.5, y * uy + 3, w * ux - 5, h * uy * 0.55)
  }
  const y0 = 0.3
  for (let i = 0; i < 13; i++) key(0.3 + i * (i === 0 ? 1 : 1.12) + (i > 0 ? 0.6 : 0), y0, 1, 0.8)
  const rows: [number, number[]][] = [
    [0.3, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2]],
    [0.3, [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5]],
    [0.3, [1.8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.2]],
    [0.3, [1.3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.7]],
    [0.3, [1.4, 1.2, 1.2, 6.2, 1.2, 1.2, 1.4, 1.2]],
  ]
  rows.forEach(([x0, ws], r) => {
    let x = x0
    for (const w of ws) {
      key(x, 1.3 + r, w)
      x += w
    }
  })
  // Flèches et pavé numérique
  key(16.2, 5.3, 1)
  key(17.2, 5.3, 1)
  key(18.2, 5.3, 1)
  key(17.2, 4.3, 1)
  for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) if (!(r === 4 && c === 0)) key(18.6 + c, 1.3 + r, 1)
}

/** Façade d'unité centrale : grille d'aération, baie, bouton et ports en façade. */
const tower: Draw = (ctx, s) => {
  ctx.fillStyle = '#25292e'
  ctx.fillRect(0, 0, s, s)
  ctx.fillStyle = '#1a1d21'
  for (let y = s * 0.42; y < s * 0.95; y += 7) for (let x = s * 0.12 + ((y / 7) % 2) * 3.5; x < s * 0.88; x += 7) ctx.fillRect(x, y, 4, 4)
  ctx.fillStyle = '#30353b'
  ctx.fillRect(s * 0.1, s * 0.08, s * 0.8, s * 0.12)
  ctx.fillStyle = '#15181b'
  ctx.fillRect(s * 0.14, s * 0.12, s * 0.72, s * 0.02)
  // Bouton d'alimentation (anneau lumineux)
  ctx.strokeStyle = '#5fb4ff'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(s * 0.5, s * 0.3, s * 0.05, 0, Math.PI * 2)
  ctx.stroke()
  // Ports USB et prise casque
  ctx.fillStyle = '#0d0f11'
  ctx.fillRect(s * 0.3, s * 0.36, s * 0.1, s * 0.025)
  ctx.fillRect(s * 0.45, s * 0.36, s * 0.1, s * 0.025)
  ctx.beginPath()
  ctx.arc(s * 0.65, s * 0.372, s * 0.015, 0, Math.PI * 2)
  ctx.fill()
}

/** Pastilles dépolies collées sur les vitres (signalétique obligatoire), fond transparent. */
const dots: Draw = (ctx, s) => {
  ctx.clearRect(0, 0, s, s)
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(s / 2, s / 2, s * 0.3, 0, Math.PI * 2)
  ctx.fill()
}

interface Kind {
  draw: Draw
  /** Découpe : les pixels transparents du dessin ne sont pas rendus (feuilles), faces visibles des deux côtés. */
  cutout?: boolean
  /** Taille du canvas (px). */
  size: number
  /** Motifs (dalles, mètres…) couverts par une répétition de la texture : divise uScale/vScale. */
  repeat?: number
  /** Relief tiré du dessin (0 : pas de carte de normales). */
  bump?: number
  /** Compense la valeur moyenne du dessin pour qu'une teinte donne à peu près sa couleur. */
  gain?: number
}

const KINDS = {
  carpet: { draw: carpet, size: 512, repeat: 2, bump: 2.2 },
  vinyl: { draw: vinyl, size: 512, repeat: 2, bump: 0.8 },
  wood: { draw: wood, size: 512, bump: 1.4 },
  ceiling: { draw: ceiling, size: 512, repeat: 2, bump: 2.5 },
  paint: { draw: paint, size: 256 },
  tile: { draw: tile, size: 256, bump: 3 },
  raised: { draw: raised, size: 512, repeat: 2, bump: 2.5 },
  felt: { draw: felt, size: 256, bump: 2.5 },
  fabric: { draw: fabric, size: 256, bump: 3, gain: 1.2 },
  skyline: { draw: skyline, size: 1024 },
  screen: { draw: screen, size: 256 },
  leaf: { draw: leaf, size: 256, bump: 1.2, cutout: true },
  blade: { draw: blade, size: 256, bump: 1, cutout: true },
  soil: { draw: soil, size: 128, bump: 3 },
  keyboard: { draw: keyboard, size: 512, bump: 2 },
  tower: { draw: tower, size: 256, bump: 2 },
  dots: { draw: dots, size: 64, cutout: true },
} satisfies Record<string, Kind>
export type TextureKind = keyof typeof KINDS

/**
 * Carte de normales (convention OpenGL) déduite de la luminance du dessin : le sombre est en creux
 * (joints, veines, trame), le clair en relief. Les bords se raccordent (texture répétée).
 */
function normalCanvas(src: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const s = src.width
  const data = src.getContext('2d')!.getImageData(0, 0, s, s).data
  const lum = new Float32Array(s * s)
  for (let i = 0; i < s * s; i++) lum[i] = (data[i * 4]! * 0.299 + data[i * 4 + 1]! * 0.587 + data[i * 4 + 2]! * 0.114) / 255
  const out = document.createElement('canvas')
  out.width = out.height = s
  const octx = out.getContext('2d')!
  const img = octx.createImageData(s, s)
  const h = (x: number, y: number) => lum[((y + s) % s) * s + ((x + s) % s)]!
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      // Sobel : pente horizontale et verticale.
      const dx = h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1) - h(x - 1, y - 1) - 2 * h(x - 1, y) - h(x - 1, y + 1)
      const dy = h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1) - h(x - 1, y - 1) - 2 * h(x, y - 1) - h(x + 1, y - 1)
      // Le canvas descend (y) quand la coordonnée v monte : la pente en v est -dy.
      let nx = -dx * strength
      let ny = dy * strength
      let nz = 1
      const l = Math.hypot(nx, ny, nz)
      nx /= l
      ny /= l
      nz /= l
      const o = (y * s + x) * 4
      img.data[o] = (nx * 0.5 + 0.5) * 255
      img.data[o + 1] = (ny * 0.5 + 0.5) * 255
      img.data[o + 2] = (nz * 0.5 + 0.5) * 255
      img.data[o + 3] = 255
    }
  octx.putImageData(img, 0, 0)
  return out
}

/**
 * Texture découpée sans liseré : la couleur des pixels opaques est étendue de proche en proche aux
 * pixels transparents (alpha conservé), puis envoyée brute au GPU (pas de prémultiplication).
 */
function cutoutTexture(b: Builder, kind: string, img: ImageData): Texture {
  const { width: w, height: h, data } = img
  let filled = new Uint8Array(w * h)
  let sum = [0, 0, 0]
  let count = 0
  for (let i = 0; i < w * h; i++)
    if (data[i * 4 + 3]! > 0) {
      filled[i] = 1
      for (let c = 0; c < 3; c++) sum[c]! += data[i * 4 + c]!
      count++
    }
  const N = [-1, 1, -w, w]
  for (let pass = 0; pass < 32; pass++) {
    const next = filled.slice()
    let changed = false
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        if (filled[i]) continue
        let r = 0
        let g = 0
        let bl = 0
        let n = 0
        for (const d of N) {
          const j = i + d
          if (j < 0 || j >= w * h || (d === -1 && x === 0) || (d === 1 && x === w - 1) || !filled[j]) continue
          r += data[j * 4]!
          g += data[j * 4 + 1]!
          bl += data[j * 4 + 2]!
          n++
        }
        if (!n) continue
        data[i * 4] = r / n
        data[i * 4 + 1] = g / n
        data[i * 4 + 2] = bl / n
        next[i] = 1
        changed = true
      }
    filled = next
    if (!changed) break
  }
  if (count) sum = sum.map((v) => v / count)
  const out = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      // Ligne 0 du canvas = haut de l'image = v 1 (comme les DynamicTexture).
      const o = ((h - 1 - y) * w + x) * 4
      for (let c = 0; c < 3; c++) out[o + c] = filled[i] ? data[i * 4 + c]! : sum[c]!
      out[o + 3] = data[i * 4 + 3]!
    }
  const t = RawTexture.CreateRGBATexture(out, w, h, b.scene, true, false, Texture.TRILINEAR_SAMPLINGMODE)
  t.name = `tex-${kind}`
  return t
}

/** Textures GPU de base, une par type et par scène (dessin + carte de normales). */
const bases = new WeakMap<object, Map<TextureKind, { color: Texture; normal: DynamicTexture | null }>>()

function baseTextures(b: Builder, kind: TextureKind) {
  let perScene = bases.get(b.scene)
  if (!perScene) bases.set(b.scene, (perScene = new Map()))
  let base = perScene.get(kind)
  if (!base) {
    const k: Kind = KINDS[kind]
    const dyn = new DynamicTexture(`tex-${kind}`, { width: k.size, height: k.size }, b.scene, true)
    const ctx = dyn.getContext() as unknown as CanvasRenderingContext2D
    k.draw(ctx, k.size, seededRng(kind.length * 7919))
    let color: Texture = dyn
    if (k.cutout) {
      // Le canvas met du noir sous les pixels transparents : au filtrage, ce noir bave en liseré sombre
      // autour des feuilles. On prolonge la couleur des bords sous la zone transparente.
      color = cutoutTexture(b, kind, ctx.getImageData(0, 0, k.size, k.size))
      dyn.dispose()
    } else dyn.update()
    let normal: DynamicTexture | null = null
    if (k.bump) {
      normal = new DynamicTexture(`nrm-${kind}`, normalCanvas(ctx.canvas, k.bump), b.scene, true)
      normal.update()
    }
    perScene.set(kind, (base = { color, normal }))
  }
  return base
}

/** Vue sur une texture de base avec sa propre répétition (même texture GPU, pas de copie). */
function view(b: Builder, base: Texture, u: number, v: number) {
  const internal = base.getInternalTexture()!
  internal.incrementReferences()
  const t = new Texture(null, b.scene, { internalTexture: internal })
  t.name = `${base.name}-${u}x${v}`
  t.uScale = u
  t.vScale = v
  t.anisotropicFilteringLevel = 8
  return t
}

/** Matériau texturé procédural (mis en cache par type + répétition). */
export function texturedMat(b: Builder, kind: TextureKind, o: TexturedOptions = {}) {
  const k: Kind = KINDS[kind]
  const u = (o.uScale ?? 1) / (k.repeat ?? 1)
  const v = (o.vScale ?? 1) / (k.repeat ?? 1)
  const sp = o.specular ?? 0.05
  return b.cached(`tex:${kind}:${u}:${v}:${o.emissive ?? 0}:${o.unlit ? 1 : 0}:${o.tint ?? ''}:${sp}:${o.gloss ?? 24}`, () => {
    const base = baseTextures(b, kind)
    const dt = view(b, base.color, u, v)
    const m = new StandardMaterial(`mat-${kind}-${u}-${v}`, b.scene)
    m.diffuseTexture = dt
    if (k.cutout) {
      dt.hasAlpha = true
      // Le test porte sur l'alpha final : il faut le lire dans la texture (sans mélange).
      m.useAlphaFromDiffuseTexture = true
      m.transparencyMode = Material.MATERIAL_ALPHATEST
      m.alphaCutOff = 0.5
      m.backFaceCulling = false
      m.twoSidedLighting = true
    }
    if (o.tint) m.diffuseColor = Color3.FromHexString(o.tint).scale(k.gain ?? 1)
    m.specularColor = new Color3(sp, sp, sp)
    m.specularPower = o.gloss ?? 24
    if (o.unlit) {
      m.disableLighting = true
      m.emissiveTexture = dt
      m.emissiveColor = new Color3(1, 1, 1)
    } else {
      if (o.emissive) {
        m.emissiveTexture = dt
        m.emissiveColor = new Color3(o.emissive, o.emissive, o.emissive)
      }
      if (base.normal) m.bumpTexture = view(b, base.normal, u, v)
    }
    return m
  })
}
