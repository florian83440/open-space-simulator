import type { Builder } from './builder'
import { buildDecor } from './decor'
import { buildDesks } from './desks'
import { buildMeetingRooms } from './meetingRooms'
import { buildOffice } from './office'
import { mergeStaticMeshes } from './optimize'
import { SeatRegistry } from './seats'
import { buildNetworkRack } from './networkRack'
import { buildServerRoom } from './serverRoom'
import { buildWallboard } from './wallboard'
import { buildExterior } from './exterior'
import { buildTeamZones } from './teamZones'
import { buildStockRoom } from './stockRoom'
import { buildOnboarding } from './onboarding'

/**
 * Construit l'étage statique (puis fusionne ses meshes) et renvoie les places assises, les
 * éléments dynamiques (portes à badge de la salle serveurs et du stock, baie réseau, écrans de réservation, horloge, kanban et écran mural de chaque équipe) et le soleil (ombres).
 */
export function buildWorld(b: Builder) {
  const { sun } = buildOffice(b)
  const reg = new SeatRegistry(b)
  buildDesks(b, reg)
  const roomPanels = buildMeetingRooms(b, reg)
  const server = buildServerRoom(b)
  const rack = buildNetworkRack(b)
  const { clock } = buildDecor(b, reg)
  buildTeamZones(b, reg)
  const stock = buildStockRoom(b)
  const boards = buildWallboard(b)
  const exterior = buildExterior(b)
  const onboarding = buildOnboarding(b, reg)
  mergeStaticMeshes(b.scene)
  return { seats: reg.seats, sun, server, stock, rack, roomPanels, clock, boards, exterior, onboarding }
}
