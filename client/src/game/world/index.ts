import type { Builder } from './builder'
import { buildDecor } from './decor'
import { buildDesks } from './desks'
import { buildMeetingRooms } from './meetingRooms'
import { buildOffice } from './office'
import { mergeStaticMeshes } from './optimize'
import { buildServerRoom } from './serverRoom'

/**
 * Construit l'open space statique (puis fusionne ses meshes) et renvoie les postes, le soleil
 * (pour les ombres) et l'animation du décor.
 */
export function buildWorld(b: Builder) {
  const { sun } = buildOffice(b)
  const desks = buildDesks(b)
  buildMeetingRooms(b)
  const animateServers = buildServerRoom(b)
  buildDecor(b)
  mergeStaticMeshes(b.scene)
  return { desks, sun, animate: (t: number) => animateServers(t) }
}
