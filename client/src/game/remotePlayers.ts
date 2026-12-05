import { Color3, CreatePlane, DynamicTexture, Mesh, StandardMaterial } from '@/game/babylon'
import { getRole } from '@/data/roles'
import { hashString, seededRng } from '@/logic/random'
import type { AvatarView } from '@/net/protocol'
import { animateSeated, createCharacter, poseWalk, randomLook, sitCharacter, type Character } from './player/avatar'
import type { Builder } from './world/builder'
import { noShadow } from './world/builder'
import { releaseCpuGeometry } from './world/optimize'
import type { Seat } from './world/seats'

/** Longueur d'un cycle de marche (deux pas), en mètres. */
const STRIDE = 1.3
/** Au-delà, on téléporte au lieu de glisser (reconnexion, saut de position). */
const SNAP = 6

interface Remote {
  id: string
  role: string
  name: string
  c: Character
  tag: Mesh
  x: number
  z: number
  yaw: number
  phase: number
  walk: number
  seat: Seat | null
  target: AvatarView
}

/**
 * Les autres joueurs de la partie en ligne : un personnage à la couleur de son rôle, son prénom
 * au-dessus de la tête. Les positions arrivent du serveur ~10 fois par seconde ; on les lisse.
 * Un joueur assis occupe sa place (« Poste occupé » chez les autres).
 */
export class RemotePlayers {
  private readonly remotes = new Map<string, Remote>()

  constructor(
    private readonly b: Builder,
    private readonly seats: readonly Seat[],
  ) {}

  update(dt: number, time: number, list: readonly AvatarView[]) {
    const seen = new Set<string>()
    for (const a of list) {
      seen.add(a.id)
      let r = this.remotes.get(a.id)
      if (r && (r.role !== a.role || r.name !== a.name)) {
        this.remove(r)
        r = undefined
      }
      if (!r) r = this.add(a)
      r.target = a
    }
    for (const r of [...this.remotes.values()]) if (!seen.has(r.id)) this.remove(r)

    const k = 1 - Math.exp(-dt * 10)
    for (const r of this.remotes.values()) {
      const t = r.target
      const seat = t.seat === null ? null : (this.seats[t.seat] ?? null)
      if (seat !== r.seat) {
        if (r.seat) r.seat.occupied = false
        r.seat = seat
        if (seat) {
          seat.occupied = true
          sitCharacter(r.c, seat.chairX, seat.chairZ, seat.faceY, seat.seatTop)
          r.x = seat.ix
          r.z = seat.iz
        }
      }
      if (seat) {
        animateSeated(r.c, time, r.x)
        continue
      }
      const dx = t.x - r.x
      const dz = t.z - r.z
      const d = Math.hypot(dx, dz)
      if (d > SNAP) {
        r.x = t.x
        r.z = t.z
      } else {
        r.x += dx * k
        r.z += dz * k
      }
      // Angle le plus court vers le cap visé.
      const dy = Math.atan2(Math.sin(t.yaw - r.yaw), Math.cos(t.yaw - r.yaw))
      r.yaw += dy * k
      const speed = d > SNAP ? 0 : (d * k) / Math.max(dt, 1e-3)
      r.walk += ((speed > 0.3 ? 1 : 0) - r.walk) * Math.min(1, dt * 6)
      r.phase += (dt * speed * Math.PI * 2) / STRIDE
      r.c.root.position.set(r.x, 0, r.z)
      r.c.root.rotation.y = r.yaw
      poseWalk(r.c, r.phase, r.walk)
      r.c.joints.neck.rotation.set(0.05, 0, 0)
    }
  }

  private add(a: AvatarView): Remote {
    const role = getRole(a.role)
    const c = createCharacter(this.b, randomLook(seededRng(hashString(a.id)), role.color))
    const tag = nameTag(this.b, a.name, role.court, role.color)
    tag.parent = c.root
    tag.position.set(0, 2.08, 0)
    releaseCpuGeometry(c.root.getChildMeshes())
    const r: Remote = { id: a.id, role: a.role, name: a.name, c, tag, x: a.x, z: a.z, yaw: a.yaw, phase: 0, walk: 0, seat: null, target: a }
    c.root.position.set(a.x, 0, a.z)
    this.remotes.set(a.id, r)
    return r
  }

  private remove(r: Remote) {
    if (r.seat) r.seat.occupied = false
    r.tag.material?.dispose(true, true)
    r.c.root.dispose()
    this.remotes.delete(r.id)
  }

  dispose() {
    for (const r of [...this.remotes.values()]) this.remove(r)
  }
}

/** Étiquette au-dessus de la tête (toujours face à la caméra) : prénom et rôle. */
function nameTag(b: Builder, name: string, role: string, color: string): Mesh {
  const W = 512
  const H = 128
  const dt = new DynamicTexture(`tag-${name}`, { width: W, height: H }, b.scene, true)
  dt.hasAlpha = true
  const ctx = dt.getContext() as unknown as CanvasRenderingContext2D
  ctx.clearRect(0, 0, W, H)
  ctx.font = '700 54px Segoe UI, Arial, sans-serif'
  const label = `${name} · ${role}`
  const w = Math.min(W - 8, ctx.measureText(label).width + 48)
  ctx.fillStyle = 'rgba(20, 24, 30, 0.78)'
  ctx.fillRect((W - w) / 2, 24, w, 80)
  ctx.fillStyle = color
  ctx.fillRect((W - w) / 2, 24, 8, 80)
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, W / 2 + 4, 66, W - 40)
  dt.update()
  const m = new StandardMaterial(`tagm-${name}`, b.scene)
  m.diffuseTexture = dt
  m.emissiveTexture = dt
  m.emissiveColor = new Color3(1, 1, 1)
  m.disableLighting = true
  m.useAlphaFromDiffuseTexture = true
  m.backFaceCulling = false
  const plane = CreatePlane(`tag-${name}`, { width: 0.9, height: 0.225 }, b.scene)
  plane.material = m
  plane.billboardMode = Mesh.BILLBOARDMODE_ALL
  plane.isPickable = false
  noShadow(plane)
  return plane
}
