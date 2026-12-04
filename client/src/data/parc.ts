import { COLLEAGUES } from './colleagues'
import { PEOPLE } from './people'
import { deskLocation, PRINT_LOC, SERVER_ROOM_LOC, STOCK, type AssetRecord, type AssetType } from '@/logic/fieldwork'

// Parc informatique de TechCorp (fiches GLPI de départ). Modèles génériques, sans marque.
// Postes de travail gérés par le support ; serveurs et réseau par l'administrateur (niveau 3).

export const MODELS: Record<AssetType, string> = {
  pc: 'Tour bureautique — i5, 16 Go, SSD 512 Go',
  portable: 'Portable 14 pouces — i5, 16 Go',
  ecran: 'Écran 24 pouces IPS',
  clavier: 'Clavier filaire AZERTY',
  souris: 'Souris filaire',
  imprimante: 'Multifonction laser A4',
  serveur: 'Serveur rack 1U',
  reseau: 'Équipement réseau rack',
}
const PREFIX: Record<AssetType, string> = {
  pc: 'PC', portable: 'POR', ecran: 'ECR', clavier: 'CLA', souris: 'SOU', imprimante: 'IMP', serveur: 'SRV', reseau: 'NET',
}

function serial(id: string) {
  let h = 7
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return `SN${h.toString(36).toUpperCase().padStart(8, '0').slice(0, 8)}`
}

export function seedParc(): AssetRecord[] {
  const out: AssetRecord[] = []
  const n: Partial<Record<AssetType, number>> = {}
  const add = (type: AssetType, user: string | null, location: string, status: AssetRecord['status'] = 'service', id?: string, comment = '') => {
    n[type] = (n[type] ?? 100) + 7
    const rid = id ?? `${PREFIX[type]}-0${n[type]}`
    out.push({ id: rid, type, model: MODELS[type], serial: serial(rid), status, user, location, comment })
  }
  // Postes des collègues des autres équipes (PC, écran, clavier).
  for (const c of COLLEAGUES) {
    add('pc', c.name, deskLocation(c.name))
    add('ecran', c.name, deskLocation(c.name))
    add('clavier', c.name, deskLocation(c.name))
  }
  // Postes de l'équipe TechShop.
  for (const p of Object.values(PEOPLE)) {
    if (!p.role) continue
    add('pc', p.name, deskLocation(p.name))
    add('ecran', p.name, deskLocation(p.name))
  }
  // Stock informatique : matériel prêt à être installé.
  add('pc', null, STOCK, 'stock', undefined, 'Master Windows à jour, prêt à attribuer')
  add('pc', null, STOCK, 'stock', undefined, 'Master Windows à jour, prêt à attribuer')
  add('portable', null, STOCK, 'stock', undefined, 'Portable de prêt')
  for (let i = 0; i < 3; i++) add('ecran', null, STOCK, 'stock')
  add('clavier', null, STOCK, 'stock')
  add('clavier', null, STOCK, 'stock')
  add('souris', null, STOCK, 'stock')
  add('souris', null, STOCK, 'stock')
  add('ecran', null, STOCK, 'reparation', undefined, 'Dalle rayée, retour fournisseur prévu')
  // Imprimantes et infrastructure (salle serveurs : gérée par l'admin).
  add('imprimante', null, PRINT_LOC, 'service', 'IMP-01')
  add('imprimante', null, PRINT_LOC, 'reparation', 'IMP-02', 'Erreur 50.4 (alimentation) — pièce commandée, voir GLPI n° 1041')
  add('serveur', null, SERVER_ROOM_LOC, 'service', 'SRV-DB-01', 'Base de données de production')
  add('serveur', null, SERVER_ROOM_LOC, 'service', 'SRV-WEB-01', 'Serveur web de production')
  add('reseau', null, SERVER_ROOM_LOC, 'service', 'SW-ETAGE-01', 'Switch d’étage 24 ports')
  add('reseau', null, SERVER_ROOM_LOC, 'service', 'FW-01', 'Pare-feu')
  return out
}

/** Lieux proposés dans la fiche GLPI. */
export function parcLocations(): string[] {
  const names = [...COLLEAGUES.map((c) => c.name), ...Object.values(PEOPLE).filter((p) => p.role).map((p) => p.name)]
  return [STOCK, SERVER_ROOM_LOC, PRINT_LOC, ...names.map(deskLocation)]
}
