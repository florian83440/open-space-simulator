/** Nom de la zone où se trouve le joueur (affiché dans le HUD). */
export function zoneAt(x: number, z: number): string {
  if (x > 9 && z > 4) return 'Salle serveurs'
  if (z > 6.5 && x < 0 && x > -17) return x < -8.5 ? 'Salle de réunion 1' : 'Salle de réunion 2'
  return 'Open space'
}
