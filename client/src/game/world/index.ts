import type { Builder } from './builder'
import { buildDecor } from './decor'
import { buildDesks } from './desks'
import { buildMeetingRooms } from './meetingRooms'
import { buildOffice } from './office'
import { mergeStaticMeshes } from './optimize'
import { SeatRegistry } from './seats'
import { buildNetworkRack } from './networkRack'
import { buildServerRoom } from './serverRoom'

/**
 * Construit l'étage statique (puis fusionne ses meshes) et renvoie les places assises, les
 * éléments dynamiques (porte à badge, baie réseau, écrans de réservation, horloge) et le soleil (ombres).
 */
export function buildWorld(b: Builder) {
  const { sun } = buildOffice(b)
  const reg = new SeatRegistry(b)
  buildDesks(b, reg)
  const roomPanels = buildMeetingRooms(b, reg)
  const server = buildServerRoom(b)
  const rack = buildNetworkRack(b)
  const { clock } = buildDecor(b, reg)
  mergeStaticMeshes(b.scene)
  return { seats: reg.seats, sun, server, rack, roomPanels, clock }
}
