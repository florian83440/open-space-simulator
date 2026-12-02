import { Mesh, ShadowGenerator, type DirectionalLight, type Scene } from '@/game/babylon'

/**
 * Fusionne les meshes statiques qui partagent un matériau : quelques dizaines d'appels de rendu au
 * lieu de plusieurs centaines (indispensable sur les PC de salle de cours).
 * Restent séparés : meshes animés (`keep`), invisibles ou visables (postes).
 */
export function mergeStaticMeshes(scene: Scene) {
  const groups = new Map<string, Mesh[]>()
  for (const m of scene.meshes) {
    if (!(m instanceof Mesh) || !m.material || !m.isVisible || m.isPickable) continue
    if (m.metadata?.keep || m.getTotalVertices() === 0) continue
    const key = `${m.material.uniqueId}|${m.checkCollisions ? 1 : 0}|${m.metadata?.noShadow ? 1 : 0}`
    let g = groups.get(key)
    if (!g) groups.set(key, (g = []))
    g.push(m)
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const first = group[0]!
    const collide = first.checkCollisions
    const meta = first.metadata
    const merged = Mesh.MergeMeshes(group, true, true)
    if (!merged) continue
    merged.checkCollisions = collide
    merged.isPickable = false
    merged.metadata = meta
  }
  for (const m of scene.meshes) if (!m.metadata?.keep) m.freezeWorldMatrix()
}

/** Ombres douces du soleil sur tout le décor (sauf sols, plafond, vitres et éléments lumineux). */
export function setupShadows(scene: Scene, sun: DirectionalLight) {
  const sg = new ShadowGenerator(2048, sun)
  sg.usePercentageCloserFiltering = true
  sg.filteringQuality = ShadowGenerator.QUALITY_MEDIUM
  sg.bias = 0.0012
  sg.normalBias = 0.015
  sg.darkness = 0.35
  sun.autoCalcShadowZBounds = true
  for (const m of scene.meshes) {
    if (!m.isVisible) continue
    m.receiveShadows = true
    if (m.metadata?.noShadow || (m.material?.alpha ?? 1) < 1) continue
    sg.addShadowCaster(m, false)
  }
  return sg
}
