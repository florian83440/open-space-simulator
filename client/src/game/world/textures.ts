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
  ctx.fillStyle = '#56627a'
  ctx.fillRect(0, 0, s, s)
  speckle(ctx, s, rng, s * 40, '#6f7c95', '#414b5e', 0.55)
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

const DRAWS = { carpet, vinyl, wood, ceiling } as const
export type TextureKind = keyof typeof DRAWS

/** Matériau texturé procédural (mis en cache par type + répétition). */
export function texturedMat(b: Builder, kind: TextureKind, o: TexturedOptions = {}) {
  const u = o.uScale ?? 1
  const v = o.vScale ?? 1
  return b.cached(`tex:${kind}:${u}:${v}:${o.emissive ?? 0}`, () => {
    const size = 256
    const dt = new DynamicTexture(`tex-${kind}`, { width: size, height: size }, b.scene, true)
    const ctx = dt.getContext() as unknown as CanvasRenderingContext2D
    DRAWS[kind](ctx, size, seededRng(kind.length * 7919))
    dt.update()
    dt.uScale = u
    dt.vScale = v
    dt.anisotropicFilteringLevel = 8
    const m = new StandardMaterial(`mat-${kind}-${u}-${v}`, b.scene)
    m.diffuseTexture = dt
    const sp = o.specular ?? 0.05
    m.specularColor = new Color3(sp, sp, sp)
    m.specularPower = o.gloss ?? 24
    if (o.emissive) {
      m.emissiveTexture = dt
      m.emissiveColor = new Color3(o.emissive, o.emissive, o.emissive)
    }
    return m
  })
}
