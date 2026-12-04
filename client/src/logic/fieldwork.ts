// Interventions physiques du technicien support (pur, portable serveur) : on se déplace au poste de
// l'utilisateur, on diagnostique, on va chercher du matériel au stock informatique, on remplace,
// on rapporte l'ancien, puis on met à jour le parc dans GLPI et on clôture le ticket.
// La réalité physique (où est chaque équipement, ce qui est en panne) est distincte de la fiche GLPI :
// c'est au technicien de tenir la fiche à jour. Le retour est un score, jamais la correction.

export type AssetType = 'pc' | 'ecran' | 'clavier' | 'souris' | 'portable' | 'imprimante' | 'serveur' | 'reseau'
export type AssetStatus = 'service' | 'stock' | 'reparation' | 'rebut'

export const ASSET_TYPES: { id: AssetType; label: string; group: 'support' | 'admin' }[] = [
  { id: 'pc', label: 'Ordinateur fixe', group: 'support' },
  { id: 'portable', label: 'Ordinateur portable', group: 'support' },
  { id: 'ecran', label: 'Écran', group: 'support' },
  { id: 'clavier', label: 'Clavier', group: 'support' },
  { id: 'souris', label: 'Souris', group: 'support' },
  { id: 'imprimante', label: 'Imprimante', group: 'support' },
  { id: 'serveur', label: 'Serveur', group: 'admin' },
  { id: 'reseau', label: 'Équipement réseau', group: 'admin' },
]
export const ASSET_STATUSES: { id: AssetStatus; label: string; color: string }[] = [
  { id: 'service', label: 'En service', color: '#2f9e44' },
  { id: 'stock', label: 'En stock', color: '#1c7ed6' },
  { id: 'reparation', label: 'En réparation', color: '#f59f00' },
  { id: 'rebut', label: 'Au rebut', color: '#868e96' },
]
export const typeLabel = (t: AssetType) => ASSET_TYPES.find((x) => x.id === t)!.label
export const statusLabel = (s: AssetStatus) => ASSET_STATUSES.find((x) => x.id === s)!.label
/** Groupe GLPI qui gère ce type de matériel : postes de travail au support, infrastructure à l'admin. */
export const assetGroup = (t: AssetType) => ASSET_TYPES.find((x) => x.id === t)!.group

export const STOCK = 'Stock informatique'
export const SERVER_ROOM_LOC = 'Salle serveurs'
export const deskLocation = (name: string) => `Poste de ${name}`
export const PRINT_LOC = 'Open space — coin impression'

/** Fiche GLPI d'un équipement (ce que dit la documentation). */
export interface AssetRecord {
  id: string
  type: AssetType
  model: string
  serial: string
  status: AssetStatus
  /** Utilisateur (nom) à qui il est attribué. */
  user: string | null
  location: string
  comment: string
}

/** Où se trouve physiquement l'équipement. */
export type Place = { at: 'desk'; who: string } | { at: 'stock' } | { at: 'hands' } | { at: 'server' }

// ── Actions au poste ─────────────────────────────────────────────────────────────────────────
export type ActionId =
  | 'ecouter' | 'identite' | 'cables' | 'alim' | 'redemarrer' | 'demarrage' | 'disque' | 'reseau' | 'compte'
  | 'deverrouiller' | 'mdp-provisoire' | 'mdp-definitif' | 'nettoyer' | 'sauvegarder' | 'restaurer'
  | 'remplacer' | 'ajouter' | 'tester'
  | 'imp-ecran' | 'imp-file' | 'imp-reseau' | 'imp-test' | 'imp-bourrage' | 'imp-papier' | 'imp-toner' | 'imp-reveil'
  | 'imp-prestataire'

/** Où se fait l'action : au poste de l'utilisateur, à l'imprimante, ou aux deux. */
type Site = 'poste' | 'imprimante' | 'tous'

export const ACTIONS: { id: ActionId; label: string; kind: 'diag' | 'logiciel' | 'materiel' | 'fin'; site: Site }[] = [
  { id: 'ecouter', label: 'Faire décrire le problème à l’utilisateur', kind: 'diag', site: 'tous' },
  { id: 'identite', label: 'Vérifier l’identité (badge professionnel)', kind: 'diag', site: 'poste' },
  { id: 'cables', label: 'Vérifier les câbles et les branchements', kind: 'diag', site: 'tous' },
  { id: 'alim', label: 'Vérifier l’alimentation (voyants, prise)', kind: 'diag', site: 'tous' },
  { id: 'redemarrer', label: 'Redémarrer le poste', kind: 'diag', site: 'poste' },
  { id: 'demarrage', label: 'Observer le démarrage et lancer le diagnostic matériel', kind: 'diag', site: 'poste' },
  { id: 'disque', label: 'Regarder l’espace disque et le gestionnaire des tâches', kind: 'diag', site: 'poste' },
  { id: 'reseau', label: 'Tester le réseau (voyant de la carte, ipconfig, autre prise)', kind: 'diag', site: 'poste' },
  { id: 'compte', label: 'Consulter l’état du compte dans l’annuaire', kind: 'diag', site: 'poste' },
  { id: 'imp-ecran', label: 'Lire le message et les voyants du panneau de l’imprimante', kind: 'diag', site: 'imprimante' },
  { id: 'imp-file', label: 'Consulter la file d’attente d’impression', kind: 'diag', site: 'imprimante' },
  { id: 'imp-reseau', label: 'Afficher la configuration réseau de l’imprimante (adresse IP, lien)', kind: 'diag', site: 'imprimante' },
  { id: 'imp-test', label: 'Imprimer une page de test depuis le panneau', kind: 'diag', site: 'imprimante' },
  { id: 'deverrouiller', label: 'Déverrouiller le compte', kind: 'logiciel', site: 'poste' },
  { id: 'mdp-provisoire', label: 'Réinitialiser le mot de passe (provisoire, à changer à la connexion)', kind: 'logiciel', site: 'poste' },
  { id: 'mdp-definitif', label: 'Choisir un nouveau mot de passe et le dicter à l’utilisateur', kind: 'logiciel', site: 'poste' },
  { id: 'nettoyer', label: 'Nettoyer les fichiers temporaires et vider la corbeille', kind: 'logiciel', site: 'poste' },
  { id: 'sauvegarder', label: 'Sauvegarder les données de l’utilisateur sur le partage réseau', kind: 'logiciel', site: 'poste' },
  { id: 'restaurer', label: 'Restaurer les données de l’utilisateur', kind: 'logiciel', site: 'poste' },
  { id: 'imp-bourrage', label: 'Ouvrir les capots et retirer le papier coincé', kind: 'logiciel', site: 'imprimante' },
  { id: 'imp-papier', label: 'Vider le bac et le recharger avec une rame neuve, guides ajustés', kind: 'logiciel', site: 'imprimante' },
  { id: 'imp-toner', label: 'Remplacer la cartouche de toner (consommable)', kind: 'logiciel', site: 'imprimante' },
  { id: 'imp-reveil', label: 'Éteindre l’imprimante 30 secondes puis la rallumer', kind: 'logiciel', site: 'imprimante' },
  { id: 'imp-prestataire', label: 'Appeler le prestataire de maintenance (contrat) et ouvrir une demande', kind: 'logiciel', site: 'imprimante' },
  { id: 'remplacer', label: 'Remplacer l’équipement du même type par celui que je porte', kind: 'materiel', site: 'poste' },
  { id: 'ajouter', label: 'Installer en plus l’équipement que je porte', kind: 'materiel', site: 'poste' },
  { id: 'tester', label: 'Faire vérifier par l’utilisateur', kind: 'fin', site: 'tous' },
]
export const actionLabel = (a: ActionId) => ACTIONS.find((x) => x.id === a)!.label
/** Actions proposées pour cette intervention : au poste de l'utilisateur ou à l'imprimante. */
export const actionsFor = (iv: FieldIntervention) => ACTIONS.filter((a) => a.site === 'tous' || a.site === (iv.printer ? 'imprimante' : 'poste'))

/** Actions qui changent quelque chose : on fait vérifier par l'utilisateur APRÈS la dernière. */
const WORK: readonly ActionId[] = [
  'remplacer', 'ajouter', 'deverrouiller', 'mdp-provisoire', 'mdp-definitif', 'nettoyer', 'restaurer',
  'imp-bourrage', 'imp-papier', 'imp-toner', 'imp-reveil',
]

/** Ce qui est cassé, caché au joueur. */
export type Fault =
  | { kind: 'materiel'; type: AssetType }
  | { kind: 'logiciel'; actions: ActionId[] }
  | { kind: 'aucune' } // une demande (ajout de matériel), pas une panne
  | { kind: 'n3' } // hors de portée du support : à escalader
  | { kind: 'prestataire' } // panne lourde sous contrat de maintenance : on appelle le prestataire

export type FieldCheck =
  | { k: 'did'; a: ActionId }
  | { k: 'not'; a: ActionId }
  | { k: 'before'; a: ActionId; b: ActionId }
  | { k: 'fixed' }
  | { k: 'tested' }
  | { k: 'only'; type: AssetType }
  | { k: 'added'; type: AssetType }
  | { k: 'no-hardware' }
  | { k: 'record-new'; type: AssetType }
  | { k: 'record-old'; type: AssetType; status: AssetStatus[] }
  | { k: 'returned'; type: AssetType }
  | { k: 'followup' }
  | { k: 'escalated'; to: 'admin' | 'securite' }
  | { k: 'kept' }
  /** La fiche GLPI de cet équipement (imprimante) a le bon statut. */
  | { k: 'record'; id: string; status: AssetStatus[] }

export interface FieldIntervention {
  id: string
  titre: string
  tuto?: boolean
  difficulte: number
  /** Collègue PNJ qui a le problème (id de data/colleagues.ts). */
  colleague: string
  /** Imprimante partagée concernée (n° du parc) : l'intervention se fait au coin impression, pas au poste. */
  printer?: string
  type: 'Incident' | 'Demande'
  category: 'Matériel' | 'Compte / accès' | 'Application' | 'Réseau'
  urgency: 'Basse' | 'Moyenne' | 'Haute'
  /** Ce que l'utilisateur écrit dans son ticket (le symptôme, jamais la cause). */
  ticket: string
  fault: Fault
  /** Les données de l'utilisateur doivent suivre en cas de changement de PC. */
  donnees?: boolean
  /** Ce qu'on observe pour chaque action de diagnostic (sinon : rien d'anormal). */
  obs: Partial<Record<ActionId, string>>
  /** Réponse de l'utilisateur quand ce n'est toujours pas réglé. */
  stillBroken: string
  checks: FieldCheck[]
}

export interface Swap {
  action: 'remplacer' | 'ajouter'
  type: AssetType
  installed: string
  removed: string | null
}

export interface FieldState {
  /** Utilisateur concerné (nom). */
  user: string
  place: Record<string, Place>
  broken: string[]
  hands: string | null
  log: ActionId[]
  swaps: Swap[]
  /** Équipement d'origine de l'utilisateur, par type. */
  orig: Partial<Record<AssetType, string>>
  /** Données sauvegardées / restaurées sur le poste en place. */
  backup: boolean
  restored: boolean
}

export const atDesk = (p: Place | undefined, who: string) => p?.at === 'desk' && p.who === who

/** État de départ : lieux réels = fiches du parc, panne posée sur l'équipement de l'utilisateur. */
export function startField(iv: FieldIntervention, user: string, records: readonly AssetRecord[], prev?: Record<string, Place>): FieldState {
  const place: Record<string, Place> = { ...prev }
  for (const r of records) {
    if (place[r.id]) continue
    if (r.location === STOCK) place[r.id] = { at: 'stock' }
    else if (r.location === SERVER_ROOM_LOC) place[r.id] = { at: 'server' }
    else if (r.user && r.location === deskLocation(r.user)) place[r.id] = { at: 'desk', who: r.user }
    else place[r.id] = { at: 'server' }
  }
  const orig: FieldState['orig'] = {}
  for (const r of records) if (atDesk(place[r.id], user) && !orig[r.type]) orig[r.type] = r.id
  const broken = iv.fault.kind === 'materiel' && orig[iv.fault.type] ? [orig[iv.fault.type]!] : []
  return { user, place, broken, hands: null, log: [], swaps: [], orig, backup: false, restored: false }
}

const DEFAULT_OBS = 'Rien d’anormal de ce côté.'

/** Applique une action au poste ; renvoie ce que voit le technicien. */
export function act(iv: FieldIntervention, s: FieldState, a: ActionId, records: readonly AssetRecord[]): string {
  const rec = (id: string) => records.find((r) => r.id === id)
  const name = (id: string) => {
    const r = rec(id)
    return r ? `${typeLabel(r.type).toLowerCase()} ${r.id}` : id
  }
  if (a === 'remplacer' || a === 'ajouter') {
    const held = s.hands
    const r = held ? rec(held) : undefined
    if (!held || !r) return 'Tu n’as rien en main : passe d’abord au stock informatique.'
    if (s.broken.includes(held)) return 'Cet équipement ne s’allume pas : il est lui-même en panne.'
    s.log.push(a)
    if (a === 'ajouter') {
      s.place[held] = { at: 'desk', who: s.user }
      s.hands = null
      s.swaps.push({ action: a, type: r.type, installed: held, removed: null })
      return `Tu installes ${name(held)} sur le poste, en plus de l’existant.`
    }
    const old = Object.keys(s.place).find((id) => atDesk(s.place[id], s.user) && rec(id)?.type === r.type)
    s.place[held] = { at: 'desk', who: s.user }
    s.hands = old ?? null
    if (old) s.place[old] = { at: 'hands' }
    s.swaps.push({ action: a, type: r.type, installed: held, removed: old ?? null })
    if (r.type === 'pc') s.restored = false
    return old
      ? `Tu installes ${name(held)} et tu récupères ${name(old)}, que tu as maintenant en main.`
      : `Tu installes ${name(held)} (il n’y en avait pas sur ce poste).`
  }
  s.log.push(a)
  // La page de test dépend de l'état réel de l'imprimante (obs['imp-test'] : ce qu'on voit tant que ce n'est pas réglé).
  if (a === 'imp-test') return isFixed(iv, s, records) ? 'La page de test sort, nette et sans trace.' : iv.obs['imp-test'] ?? 'Rien ne sort : l’imprimante affiche toujours son erreur.'
  if (a === 'tester') return isFixed(iv, s, records) ? (iv.donnees && !s.restored ? 'Le poste fonctionne… mais où sont passés tous mes documents ?' : 'Ça marche, merci beaucoup !') : iv.stillBroken
  if (a === 'sauvegarder') {
    if (s.swaps.some((w) => w.type === 'pc')) return 'Ce PC vient d’être installé : il n’y a encore rien à sauvegarder dessus.'
    s.backup = true
    return iv.obs.sauvegarder ?? 'Documents, bureau et favoris copiés sur le partage réseau de l’utilisateur.'
  }
  if (a === 'restaurer') {
    if (!s.backup) return 'Aucune sauvegarde récente de cet utilisateur sur le partage réseau.'
    s.restored = true
    return 'Les données de l’utilisateur sont recopiées sur le poste.'
  }
  return iv.obs[a] ?? DEFAULT_OBS
}

/** La panne est-elle réglée (vu de l'utilisateur) ? */
export function isFixed(iv: FieldIntervention, s: FieldState, records: readonly AssetRecord[]): boolean {
  const f = iv.fault
  if (f.kind === 'n3' || f.kind === 'prestataire') return false
  if (f.kind === 'logiciel') return f.actions.some((a) => s.log.includes(a))
  if (f.kind === 'aucune') return s.swaps.some((w) => w.action === 'ajouter')
  const here = Object.keys(s.place).filter((id) => atDesk(s.place[id], s.user) && records.find((r) => r.id === id)?.type === f.type)
  return here.length > 0 && here.every((id) => !s.broken.includes(id))
}

export interface FieldContext {
  records: readonly AssetRecord[]
  /** Un suivi du technicien a été écrit sur le ticket. */
  followup: boolean
  /** Groupe du ticket à la clôture. */
  group: 'support' | 'admin' | 'securite'
}

function check(iv: FieldIntervention, s: FieldState, c: FieldCheck, ctx: FieldContext): boolean {
  const rec = (id: string | undefined) => (id ? ctx.records.find((r) => r.id === id) : undefined)
  const first = (a: ActionId) => s.log.indexOf(a)
  switch (c.k) {
    case 'did':
      return s.log.includes(c.a)
    case 'not':
      return !s.log.includes(c.a)
    case 'before':
      return first(c.a) >= 0 && first(c.b) >= 0 && first(c.a) < first(c.b)
    case 'fixed':
      return isFixed(iv, s, ctx.records) && (!iv.donnees || s.restored)
    case 'tested': {
      const last = s.log.lastIndexOf('tester')
      const work = Math.max(...WORK.map((a) => s.log.lastIndexOf(a)))
      return last >= 0 && last > work
    }
    case 'only':
      return s.swaps.length > 0 && s.swaps.every((w) => w.type === c.type)
    case 'added':
      return s.swaps.length > 0 && s.swaps.every((w) => w.action === 'ajouter' && w.type === c.type)
    case 'no-hardware':
      return s.swaps.length === 0
    case 'record-new': {
      const id = Object.keys(s.place).find((x) => atDesk(s.place[x], s.user) && rec(x)?.type === c.type && x !== s.orig[c.type])
      const r = rec(id)
      return !!r && r.status === 'service' && r.user === s.user && r.location === deskLocation(s.user)
    }
    case 'record-old': {
      const id = s.orig[c.type]
      const r = rec(id)
      return !!r && s.place[id!]?.at === 'stock' && c.status.includes(r.status) && r.user === null && r.location === STOCK
    }
    case 'returned': {
      const id = s.orig[c.type]
      return !!id && s.place[id]?.at === 'stock'
    }
    case 'followup':
      return ctx.followup
    case 'escalated':
      return ctx.group === c.to
    case 'kept':
      return ctx.group === 'support'
    case 'record': {
      const r = rec(c.id)
      return !!r && c.status.includes(r.status)
    }
  }
}

export function maxFieldPoints(iv: FieldIntervention): number {
  return iv.tuto ? 10 : 20 + 10 * (iv.difficulte - 1)
}

export interface FieldResult {
  score: number
  detail: string
  pts: number
}

export function scoreField(iv: FieldIntervention, s: FieldState, ctx: FieldContext): FieldResult {
  const ok = iv.checks.filter((c) => check(iv, s, c, ctx)).length
  const tot = iv.checks.length
  const score = tot ? ok / tot : 0
  return { score, detail: `${ok} / ${tot} points de contrôle conformes`, pts: Math.round(score * maxFieldPoints(iv)) }
}

/** Heure d'arrivée (minutes) de l'intervention du jour : entre 9 h 35 et 11 h, stable. */
export function fieldTime(day: number, seed = 0): number {
  let h = 2166136261 ^ seed
  for (const c of `terrain:${day}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return 575 + ((h >>> 0) % 85)
}
