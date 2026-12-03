import { BOOTH, HALL, KITCHEN, LOUNGE, MEETING_ROOMS, SERVER_ROOM, inRect } from './layout'

/** Nom de la zone où se trouve le joueur (affiché dans le HUD). */
export function zoneAt(x: number, z: number): string {
  if (inRect(SERVER_ROOM, x, z) && z > SERVER_ROOM.z0 + 0.1) return 'Salle serveurs'
  for (const r of MEETING_ROOMS)
    if (Math.abs(x - r.x) < r.w / 2 && Math.abs(z - r.z) < r.d / 2) return r.name
  if (Math.abs(x - BOOTH.x) < 0.65 && Math.abs(z - BOOTH.z) < 0.65) return 'Cabine téléphonique'
  if (inRect(KITCHEN, x, z)) return 'Cafétéria'
  if (inRect(LOUNGE, x, z)) return 'Espace détente'
  if (inRect(HALL, x, z)) return 'Accueil'
  return 'Open space'
}
