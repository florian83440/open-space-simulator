import type { RoleId } from '../roles'
import type { TeamId } from '../teams'

export type IssueType = 'story' | 'bug' | 'task' | 'epic'
export type IssueStatus = 'todo' | 'progress' | 'review' | 'done'
export type IssuePriority = 'highest' | 'high' | 'medium' | 'low'

export interface Issue {
  key: string
  type: IssueType
  summary: string
  description: string
  status: IssueStatus
  priority: IssuePriority
  assignee: RoleId | null
  reporter: RoleId
  points: number | null
  epic: string | null
  /** Dans le sprint actif, ou au backlog. */
  sprint: boolean
  /** Rang dans le backlog (plus petit = plus haut). */
  rank: number
  labels: string[]
  /** Équipe qui porte le ticket dans son sprint ; absent = backlog produit commun ou pôle transverse. */
  team?: TeamId
}

export const STATUSES: { id: IssueStatus; label: string }[] = [
  { id: 'todo', label: 'À faire' },
  { id: 'progress', label: 'En cours' },
  { id: 'review', label: 'En revue' },
  { id: 'done', label: 'Terminé' },
]

export const PRIORITIES: { id: IssuePriority; label: string; color: string }[] = [
  { id: 'highest', label: 'La plus haute', color: '#c9372c' },
  { id: 'high', label: 'Haute', color: '#e2483d' },
  { id: 'medium', label: 'Moyenne', color: '#e2b203' },
  { id: 'low', label: 'Basse', color: '#1d7afc' },
]

export const ISSUE_TYPES: { id: IssueType; label: string; color: string }[] = [
  { id: 'story', label: 'Story', color: '#63ba3c' },
  { id: 'bug', label: 'Bug', color: '#e5493a' },
  { id: 'task', label: 'Tâche', color: '#4bade8' },
  { id: 'epic', label: 'Epic', color: '#904ee2' },
]

export const EPICS = [
  { key: 'TS-1', name: 'Panier', color: '#dfd8fd' },
  { key: 'TS-2', name: 'Paiement', color: '#d3f1a7' },
  { key: 'TS-3', name: 'Suivi de commande', color: '#cce0ff' },
]

const i = (
  key: string, type: IssueType, summary: string, status: IssueStatus, priority: IssuePriority,
  assignee: RoleId | null, points: number | null, epic: string | null, sprint: boolean, rank: number,
  description = '', reporter: RoleId = 'po', labels: string[] = [],
): Issue => ({ key, type, summary, status, priority, assignee, points, epic, sprint, rank, description, reporter, labels })

const SEED: Issue[] = [
  i('TS-41', 'story', 'Sauvegarder le panier d’un client connecté', 'progress', 'highest', 'dev', 5, 'TS-1', true, 1,
    'En tant que client connecté, je veux retrouver mon panier sur un autre appareil afin de finir ma commande plus tard.\n\nCritères d’acceptation :\n- le panier est enregistré à chaque modification ;\n- il est restauré à la connexion ;\n- les articles plus disponibles sont signalés.'),
  i('TS-44', 'bug', 'Total TTC faux quand on change la quantité après un code promo', 'todo', 'highest', 'dev', 3, 'TS-1', true, 2,
    'Étapes :\n1. Ajouter 2 articles au panier\n2. Appliquer le code PROMO10\n3. Passer la quantité du 1er article à 3\n\nRésultat obtenu : la remise est appliquée deux fois.\nRésultat attendu : 10 % de remise sur le total HT.', 'qa', ['recette']),
  i('TS-42', 'story', 'Afficher un résumé du panier dans l’en-tête', 'review', 'medium', 'dev', 2, 'TS-1', true, 3,
    'En tant que visiteur, je veux voir le nombre d’articles et le total dans l’en-tête afin de suivre mes achats.'),
  i('TS-43', 'task', 'Écrire les tests du calcul de remise', 'todo', 'high', 'qa', 2, 'TS-1', true, 4, 'Couvrir : sans remise, remise %, remise fixe, cumul interdit.', 'qa'),
  i('TS-39', 'story', 'Ajouter un article au panier depuis la fiche produit', 'done', 'high', 'dev', 3, 'TS-1', true, 5),
  i('TS-40', 'task', 'Mettre en place la table `cart` en base', 'done', 'medium', 'admin', 2, 'TS-1', true, 6, '', 'dev'),
  i('TS-45', 'story', 'Payer par carte bancaire', 'todo', 'high', null, 8, 'TS-2', false, 7,
    'En tant que client, je veux payer par carte bancaire afin de valider ma commande.'),
  i('TS-47', 'story', 'Payer en 3 fois sans frais', 'todo', 'medium', null, 8, 'TS-2', false, 8,
    'En attente de précisions du client (montant minimum ? partenaire financier ?).', 'ba', ['à-préciser']),
  i('TS-48', 'story', 'Suivre l’état de ma commande', 'todo', 'medium', null, 5, 'TS-3', false, 9,
    'En tant que client, je veux voir l’étape de livraison de ma commande afin de ne pas appeler le service client.'),
  i('TS-49', 'story', 'Recevoir un e-mail à chaque changement d’état', 'todo', 'low', null, 3, 'TS-3', false, 10),
  i('TS-50', 'task', 'Mettre à jour les dépendances du front', 'todo', 'low', null, 1, null, false, 11, '', 'dev', ['technique']),
  i('TS-51', 'bug', 'Le logo est flou sur écran haute résolution', 'todo', 'low', null, 1, null, false, 12, '', 'qa'),
  i('TS-52', 'task', 'Pipeline rouge sur main : débloquer la livraison du code promo', 'todo', 'highest', 'devops', 2, null, true, 13,
    `Le pipeline #409 (commit a91c3e2) échoue au job « tests-recette ». Rien ne part en recette tant qu’il est rouge.

- identifier le test en échec dans le journal du job ;
- voir avec le Dev (bug TS-44) ;
- relancer le pipeline une fois le correctif commité.`, 'devops', ['ci']),
  i('TS-53', 'task', 'Préparer la mise en production du sprint 12', 'todo', 'high', 'devops', 3, null, true, 14,
    `Fenêtre de mise en production jeudi 14 h 30 après le go / no-go.

- pipeline main vert jusqu’en recette ;
- feu vert QA et PO ;
- prévoir le retour arrière vers la version f04b7d9.`, 'po', ['ci', 'mep']),
  i('TS-54', 'task', 'Masquer le mot de passe de la base dans les variables de la CI', 'todo', 'medium', 'devops', 1, null, false, 15, '', 'cyber', ['sécurité']),
]

/** Sprint en cours au début de la partie : le panier chez Courrier Sud, l'en-tête chez Vol de Nuit. */
const SEED_TEAM: Record<string, TeamId> = { 'TS-41': 'a', 'TS-44': 'a', 'TS-43': 'a', 'TS-40': 'a', 'TS-42': 'b', 'TS-39': 'b' }

export const ISSUE_SEED: Issue[] = SEED.map((x) => (SEED_TEAM[x.key] ? { ...x, team: SEED_TEAM[x.key] } : x))
