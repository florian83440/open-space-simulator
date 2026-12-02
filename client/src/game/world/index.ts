import type { Builder } from './builder'
import { buildDecor } from './decor'
import { buildDesks } from './desks'
import { buildMeetingRooms } from './meetingRooms'
import { buildOffice } from './office'
import { buildServerRoom } from './serverRoom'

/** Construit l'open space statique et renvoie les postes (pour l'assise et les PNJ). */
export function buildWorld(b: Builder) {
  buildOffice(b)
  const desks = buildDesks(b)
  buildMeetingRooms(b)
  buildServerRoom(b)
  buildDecor(b)
  return { desks }
}
