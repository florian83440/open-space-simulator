// Nettoyage d'un texte saisi par un joueur (pur, partagé client / serveur).

/** Texte envoyable : sans caractères de contrôle, espaces resserrés, longueur bornée ('' = refusé). */
export function cleanText(raw: unknown, max = 280): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}
