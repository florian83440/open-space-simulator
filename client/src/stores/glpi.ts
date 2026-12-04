import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { RoleId } from '@/data/roles'

export type TicketStatus = 'new' | 'assigned' | 'planned' | 'waiting' | 'solved' | 'closed'
export type TicketType = 'Incident' | 'Demande'

export const TICKET_STATUSES: { id: TicketStatus; label: string; color: string }[] = [
  { id: 'new', label: 'Nouveau', color: '#49bf4d' },
  { id: 'assigned', label: 'En cours (attribué)', color: '#49bf4d' },
  { id: 'planned', label: 'En cours (planifié)', color: '#2f9e44' },
  { id: 'waiting', label: 'En attente', color: '#f59f00' },
  { id: 'solved', label: 'Résolu', color: '#343a40' },
  { id: 'closed', label: 'Clos', color: '#868e96' },
]

export const URGENCIES = ['Très basse', 'Basse', 'Moyenne', 'Haute', 'Très haute'] as const
export const CATEGORIES = ['Matériel', 'Réseau', 'Serveur', 'Application', 'Compte / accès', 'Sécurité'] as const

/**
 * Groupes techniques : le support (niveaux 1-2) traite l'utilisateur et son poste et escalade le
 * reste ; les systèmes et réseau (niveau 3, Admin) tiennent l'infrastructure ; la sécurité (Cyber).
 */
export type TicketGroup = 'support' | 'admin' | 'securite'
export const TICKET_GROUPS: { id: TicketGroup; label: string; role: RoleId }[] = [
  { id: 'support', label: 'Support (N1/N2)', role: 'support' },
  { id: 'admin', label: 'Systèmes & réseau (N3)', role: 'admin' },
  { id: 'securite', label: 'Sécurité', role: 'cyber' },
]
export const groupLabel = (g: TicketGroup) => TICKET_GROUPS.find((x) => x.id === g)!.label
/** Groupe GLPI du rôle joué (null : le rôle n'en fait pas partie). */
export const groupOfRole = (role: RoleId): TicketGroup | null => TICKET_GROUPS.find((x) => x.role === role)?.id ?? null

export interface Followup {
  author: string
  at: string
  text: string
}

export interface Ticket {
  id: number
  type: TicketType
  title: string
  description: string
  status: TicketStatus
  urgency: (typeof URGENCIES)[number]
  category: (typeof CATEGORIES)[number]
  requester: string
  /** Groupe technique en charge. */
  group: TicketGroup
  assignee: string | null
  /** Demande scriptée liée (data/requests.ts), à traiter depuis le ticket. */
  requestKey?: string
  openedAt: string
  updatedAt: string
  followups: Followup[]
}

const seed = (): Ticket[] => [
  { id: 1043, type: 'Incident', title: 'Compte bloqué après plusieurs erreurs de mot de passe', description: 'Je n’arrive plus à me connecter à mon poste : « compte verrouillé ».', status: 'new', urgency: 'Moyenne', category: 'Compte / accès', requester: 'Romain Faure', group: 'support', assignee: null, openedAt: 'Lun. 08:52', updatedAt: 'Lun. 08:52', followups: [] },
  { id: 1042, type: 'Incident', title: 'Serveur SRV-DB-01 : espace disque presque plein', description: 'Alerte de supervision : /var/lib/mysql dépasse 85 %. Risque d’arrêt de la base de production.', status: 'assigned', urgency: 'Haute', category: 'Serveur', requester: 'Supervision', group: 'admin', assignee: 'Thomas Girard', openedAt: 'Lun. 08:47', updatedAt: 'Lun. 08:55', followups: [{ author: 'Thomas Girard', at: 'Lun. 08:55', text: 'Pris en charge. Purge des journaux binaires à prévoir.' }] },
  { id: 1041, type: 'Incident', title: 'Imprimante IMP-02 (coin impression) hors service', description: 'L’imprimante affiche « Erreur 50.4 » et ne répond plus.', status: 'waiting', urgency: 'Basse', category: 'Matériel', requester: 'Claire Martin', group: 'support', assignee: 'Yanis Morel', openedAt: 'Ven. 16:12', updatedAt: 'Ven. 17:02', followups: [{ author: 'Yanis Morel', at: 'Ven. 17:02', text: 'Pièce commandée chez le fournisseur, livraison prévue mardi.' }] },
  { id: 1040, type: 'Demande', title: 'Accès VPN pour la nouvelle QA', description: 'Julie Roux a besoin d’un accès VPN pour la recette en télétravail.', status: 'new', urgency: 'Moyenne', category: 'Compte / accès', requester: 'Inès Moreau', group: 'admin', assignee: null, openedAt: 'Lun. 08:30', updatedAt: 'Lun. 08:30', followups: [] },
  { id: 1039, type: 'Incident', title: 'Tentatives de connexion SSH répétées sur SRV-WEB-01', description: 'Le SIEM remonte plus de 300 échecs de connexion SSH depuis une adresse externe en 10 minutes.', status: 'assigned', urgency: 'Très haute', category: 'Sécurité', requester: "Sarah N'Diaye", group: 'securite', assignee: "Sarah N'Diaye", openedAt: 'Lun. 07:58', updatedAt: 'Lun. 08:10', followups: [{ author: "Sarah N'Diaye", at: 'Lun. 08:10', text: 'Adresse bloquée temporairement sur le pare-feu. Analyse en cours.' }] },
  { id: 1037, type: 'Demande', title: 'Installer Node.js 22 sur le poste DEV-07', description: 'Mise à jour nécessaire pour le projet TechShop.', status: 'solved', urgency: 'Basse', category: 'Application', requester: 'Karim Benali', group: 'support', assignee: 'Yanis Morel', openedAt: 'Jeu. 10:05', updatedAt: 'Jeu. 14:20', followups: [{ author: 'Yanis Morel', at: 'Jeu. 14:20', text: 'Installé, version 22 vérifiée.' }] },
  { id: 1034, type: 'Incident', title: 'Wi-Fi instable en salle de réunion 2', description: 'Déconnexions fréquentes pendant les visios.', status: 'closed', urgency: 'Moyenne', category: 'Réseau', requester: 'Hugo Petit', group: 'admin', assignee: 'Thomas Girard', openedAt: 'Mar. 11:40', updatedAt: 'Mer. 09:15', followups: [{ author: 'Yanis Morel', at: 'Mar. 11:55', text: 'Postes et pilotes Wi-Fi vérifiés : le problème vient de la borne. Escaladé au niveau 3.' }, { author: 'Thomas Girard', at: 'Mer. 09:15', text: 'Borne remplacée. Clos après confirmation du demandeur.' }] },
]

let seq = 1043

/** Gestion des tickets du centre de services (partagée ; serveur en V4). */
export const useGlpiStore = defineStore('glpi', () => {
  const tickets = ref<Ticket[]>(seed())

  function find(id: number) {
    return tickets.value.find((t) => t.id === id)
  }

  /** Nouveau ticket : par défaut chez le support (porte d'entrée des utilisateurs). */
  function create(t: Pick<Ticket, 'type' | 'title' | 'description' | 'urgency' | 'category' | 'requester'> & Partial<Pick<Ticket, 'group' | 'requestKey'>>, at: string) {
    const ticket: Ticket = { group: 'support', ...t, id: ++seq, status: 'new', assignee: null, openedAt: at, updatedAt: at, followups: [] }
    tickets.value.unshift(ticket)
    return ticket
  }

  function addFollowup(id: number, author: string, text: string, at: string) {
    const t = find(id)
    if (!t || !text.trim()) return
    t.followups.push({ author, at, text: text.trim() })
    t.updatedAt = at
  }

  function setStatus(id: number, status: TicketStatus, at: string) {
    const t = find(id)
    if (!t) return
    t.status = status
    t.updatedAt = at
  }

  function assign(id: number, who: string, at: string) {
    const t = find(id)
    if (!t) return
    t.assignee = who
    if (t.status === 'new') t.status = 'assigned'
    t.updatedAt = at
  }

  /** Escalade au groupe `to` : le ticket repart sans technicien attribué, avec le diagnostic en suivi. */
  function escalate(id: number, to: TicketGroup, author: string, note: string, at: string) {
    const t = find(id)
    if (!t || t.group === to) return
    t.followups.push({ author, at, text: `Escaladé à « ${groupLabel(to)} ». ${note}`.trim() })
    t.group = to
    t.assignee = null
    t.status = 'new'
    t.updatedAt = at
  }

  return { tickets, find, create, addFollowup, setStatus, assign, escalate }
})

export function ticketStatus(id: TicketStatus) {
  return TICKET_STATUSES.find((s) => s.id === id)!
}
