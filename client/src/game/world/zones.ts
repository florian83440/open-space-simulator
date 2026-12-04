import { ZONES } from '@/data/teams'
import { BOOTH, HALL, KITCHEN, LOUNGE, MANAGER_OFFICE, MEETING_ROOMS, ONBOARDING, ONBOARDING_PLACE, SERVER_ROOM, ZONE_RECTS, inRect } from './layout'

/** Nom de la zone où se trouve le joueur (affiché dans le HUD). */
export function zoneAt(x: number, z: number): string {
  if (inRect(ONBOARDING, x, z)) return ONBOARDING_PLACE
  if (inRect(SERVER_ROOM, x, z) && z > SERVER_ROOM.z0 + 0.1) return 'Salle serveurs'
  for (const r of MEETING_ROOMS)
    if (Math.abs(x - r.x) < r.w / 2 && Math.abs(z - r.z) < r.d / 2) return r.name
  if (Math.abs(x - BOOTH.x) < 0.65 && Math.abs(z - BOOTH.z) < 0.65) return 'Cabine téléphonique'
  if (inRect(KITCHEN, x, z)) return 'Cafétéria'
  if (inRect(LOUNGE, x, z)) return 'Espace détente'
  if (inRect(HALL, x, z)) return 'Accueil'
  if (inRect(MANAGER_OFFICE, x, z)) return 'Direction des projets'
  for (const { zone, rect } of ZONE_RECTS) if (inRect(rect, x, z)) return ZONES[zone].nom
  return 'Open space'
}
