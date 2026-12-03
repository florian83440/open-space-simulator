import { DynamicTexture, StandardMaterial, Color3 } from '@/game/babylon'
import { seededRng, type Rng } from '@/logic/random'
import type { Builder } from './builder'

// Textures procédurales dessinées sur canvas : aucun fichier image à charger, rendu identique
// d'une machine à l'autre (graine fixe).

type Draw = (ctx: CanvasRenderingContext2D, size: number, rng: Rng) => void

interface TexturedOptions {
  /** Répétitions de la texture sur la surface. */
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

/** Moquette en dalles de 50 cm (la texture couvre 1 m : 2×2 dalles à fibres alternées). */
const carpet: Draw = (ctx, s, rng) => {
  ctx.fillStyle = '#8a8f96'
  ctx.fillRect(0, 0, s, s)
  speckle(ctx, s, rng, s * 40, '#a3a8ae', '#6c7178', 0.55)
  // Dalles posées à quart de tour : légère différence de teinte en damier (pas de rayures fines,
  // qui créent du moiré au loin).
  const h = s / 2
  ctx.fillStyle = 'rgba(255,255,255,0.035)'
  ctx.fillRect(0, 0, h, h)
  ctx.fillRect(h, h, h, h)
  ctx.lineWidth = 1
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'
  ctx.strokeRect(0.5, 0.5, h, h)
  ctx.strokeRect(h + 0.5, h + 0.5, h - 1, h - 1)
  ctx.strokeRect(h + 0.5, 0.5, h - 1, h)
  ctx.strokeRect(0.5, h + 0.5, h, h - 1)
}

/** Sol vinyle clair, dalles de 60 cm. */
const vinyl: Draw = (ctx, s, rng) => {
  ctx.fillStyle = '#c9ccd0'
  ctx.fillRect(0, 0, s, s)
  speckle(ctx, s, rng, s * 12, '#d9dbde', '#b3b7bc', 0.5)
  ctx.strokeStyle = 'rgba(0,0,0,0.12)'
  ctx.lineWidth = 2
  ctx.strokeRect(0, 0, s, s)
}

/** Placage bois (plateaux de bureau, table de réunion). */
const wood: Draw = (ctx, s, rng) => {
  ctx.fillStyle = '#b8895a'
  ctx.fillRect(0, 0, s, s)
  for (let i = 0; i < 90; i++) {
    const y = rng() * s
    const amp = 1 + rng() * 3
    const freq = 0.01 + rng() * 0.02
    ctx.strokeStyle = rng() < 0.6 ? 'rgba(90,55,25,0.18)' : 'rgba(255,230,190,0.12)'
    ctx.lineWidth = 0.6 + rng() * 1.6
    ctx.beginPath()
    for (let x = 0; x <= s; x += 8) {
      const yy = y + Math.sin(x * freq + i) * amp
      if (x === 0) ctx.moveTo(x, yy)
      else ctx.lineTo(x, yy)
    }
    ctx.stroke()
  }
}

/** Dalle de faux plafond 60×60. */
const ceiling: Draw = (ctx, s, rng) => {
  ctx.fillStyle = '#efeeea'
  ctx.fillRect(0, 0, s, s)
  speckle(ctx, s, rng, s * 6, '#d6d4cf', '#c4c2bc', 0.7)
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'
  ctx.lineWidth = 3
  ctx.strokeRect(0, 0, s, s)
}

/** Peinture murale mate (léger grain). */
const paint: Draw = (ctx, s, rng) => {
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, s, s)
  speckle(ctx, s, rng, s * 10, '#f2f2f2', '#e6e6e6', 0.6)
}

/** Faïence de crédence (carreaux métro 7,5 × 15). */
const tile: Draw = (ctx, s) => {
  ctx.fillStyle = '#f3f4f2'
  ctx.fillRect(0, 0, s, s)
  ctx.strokeStyle = 'rgba(120,125,130,0.55)'
  ctx.lineWidth = 2
  const h = s / 8
  for (let r = 0; r < 8; r++) {
    ctx.beginPath()
    ctx.moveTo(0, r * h)
    ctx.lineTo(s, r * h)
    ctx.stroke()
    const off = r % 2 ? s / 4 : 0
    for (let x = off; x <= s; x += s / 2) {
      ctx.beginPath()
      ctx.moveTo(x, r * h)
      ctx.lineTo(x, r * h + h)
      ctx.stroke()
    }
  }
}

/** Faux plancher technique de salle serveurs (dalles 60 cm, certaines perforées). */
const raised: Draw = (ctx, s, rng) => {
  ctx.fillStyle = '#b9bec4'
  ctx.fillRect(0, 0, s, s)
  speckle(ctx, s, rng, s * 8, '#c8ccd1', '#a7acb2', 0.6)
  ctx.fillStyle = 'rgba(60,65,70,0.35)'
  for (let y = 24; y < s - 16; y += 14) for (let x = 24; x < s - 16; x += 14) ctx.fillRect(x, y, 5, 5)
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'
  ctx.lineWidth = 4
  ctx.strokeRect(0, 0, s, s)
}

/** Feutre acoustique (cloisonnettes, panneaux muraux). */
const felt: Draw = (ctx, s, rng) => {
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, s, s)
  speckle(ctx, s, rng, s * 60, '#999999', '#6a6a6a', 0.5)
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

const DRAWS = { carpet, vinyl, wood, ceiling, paint, tile, raised, felt, skyline, screen } as const
export type TextureKind = keyof typeof DRAWS
const SIZES: Partial<Record<TextureKind, number>> = { skyline: 1024 }

/** Matériau texturé procédural (mis en cache par type + répétition). */
export function texturedMat(b: Builder, kind: TextureKind, o: TexturedOptions = {}) {
  const u = o.uScale ?? 1
  const v = o.vScale ?? 1
  return b.cached(`tex:${kind}:${u}:${v}:${o.emissive ?? 0}:${o.unlit ? 1 : 0}:${o.tint ?? ''}`, () => {
    const size = SIZES[kind] ?? 256
    const dt = new DynamicTexture(`tex-${kind}`, { width: size, height: size }, b.scene, true)
    const ctx = dt.getContext() as unknown as CanvasRenderingContext2D
    DRAWS[kind](ctx, size, seededRng(kind.length * 7919))
    dt.update()
    dt.uScale = u
    dt.vScale = v
    dt.anisotropicFilteringLevel = 8
    const m = new StandardMaterial(`mat-${kind}-${u}-${v}`, b.scene)
    m.diffuseTexture = dt
    if (o.tint) m.diffuseColor = Color3.FromHexString(o.tint)
    const sp = o.specular ?? 0.05
    m.specularColor = new Color3(sp, sp, sp)
    m.specularPower = o.gloss ?? 24
    if (o.unlit) {
      m.disableLighting = true
      m.emissiveTexture = dt
      m.emissiveColor = new Color3(1, 1, 1)
    } else if (o.emissive) {
      m.emissiveTexture = dt
      m.emissiveColor = new Color3(o.emissive, o.emissive, o.emissive)
    }
    return m
  })
}
