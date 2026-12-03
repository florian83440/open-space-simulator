import { Color3, CreatePlane, DynamicTexture, StandardMaterial, type TransformNode } from '@/game/babylon'
import { keepSeparate, noShadow, type Builder, type Vec3 } from './builder'

export type SignDraw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void

export interface Sign {
  /** Redessine le panneau (affichage dynamique : réservation de salle, horloge). */
  redraw(draw: SignDraw): void
}

/**
 * Panneau plat dessiné sur canvas (texte, logo, affichage). Face visible vers -z du repère local
 * (comme un écran), lumineux si `emissive`. Résolution : `ppm` pixels par mètre.
 */
export function sign(
  b: Builder,
  name: string,
  size: readonly [number, number],
  pos: Vec3,
  rotY: number,
  draw: SignDraw,
  o: { parent?: TransformNode | null; emissive?: number; ppm?: number; dynamic?: boolean; alpha?: boolean } = {},
): Sign {
  const ppm = o.ppm ?? 256
  const w = Math.max(16, Math.round(size[0] * ppm))
  const h = Math.max(16, Math.round(size[1] * ppm))
  const dt = new DynamicTexture(`sign-${name}`, { width: w, height: h }, b.scene, true)
  dt.hasAlpha = !!o.alpha
  dt.anisotropicFilteringLevel = 4
  const ctx = dt.getContext() as unknown as CanvasRenderingContext2D
  const paint = (d: SignDraw) => {
    ctx.clearRect(0, 0, w, h)
    d(ctx, w, h)
    dt.update()
  }
  paint(draw)
  const m = new StandardMaterial(`signm-${name}`, b.scene)
  m.diffuseTexture = dt
  m.specularColor = new Color3(0.05, 0.05, 0.05)
  if (o.alpha) m.useAlphaFromDiffuseTexture = true
  const e = o.emissive ?? 0
  if (e) {
    m.emissiveTexture = dt
    m.emissiveColor = new Color3(e, e, e)
  }
  const plane = CreatePlane(`sign-${name}`, { width: size[0], height: size[1] }, b.scene)
  plane.material = m
  plane.parent = o.parent ?? null
  plane.position.set(pos[0], pos[1], pos[2])
  plane.rotation.y = rotY
  plane.isPickable = false
  noShadow(plane)
  if (o.dynamic) keepSeparate(plane)
  return { redraw: paint }
}

/** Texte centré sur une ligne, taille ajustée pour tenir dans `maxW`. */
export function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, px: number, weight = 700, family = 'Segoe UI, Arial, sans-serif') {
  let size = px
  ctx.font = `${weight} ${size}px ${family}`
  while (ctx.measureText(text).width > maxW && size > 8) {
    size -= 1
    ctx.font = `${weight} ${size}px ${family}`
  }
  ctx.fillText(text, x, y)
}
