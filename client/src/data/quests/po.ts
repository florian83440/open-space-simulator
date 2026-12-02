// Banque de mini-quêtes Product Owner (tirées au hasard, sans répétition).
//
// Pour ajouter un scénario, une ligne suffit :
//  - storySet(brief, rôles, actions, bénéfices) : les 3 premiers de chaque colonne forment les
//    3 user stories cohérentes (1-1-1, 2-2-2, 3-3-3) ; le 4ᵉ de chaque colonne est un piège.
//    Passer `valid` pour un autre appariement.
//  - backlogSet(brief, [[intitulé, valeur métier], ...]) : la valeur sert au score, jamais affichée.
// Objectif : ~100 scénarios par type.

export type FragmentType = 'role' | 'action' | 'benefit'
export const FRAGMENT_TYPES: readonly FragmentType[] = ['role', 'action', 'benefit']

export interface Fragment {
  id: string
  t: string
}

/** Un triplet [rôle, action, bénéfice] d'identifiants formant une user story cohérente. */
export type StoryTriple = readonly [string, string, string]

export interface StorySet {
  brief: string
  role: Fragment[]
  action: Fragment[]
  benefit: Fragment[]
  valid: readonly StoryTriple[]
}

export interface BacklogItem {
  id: string
  t: string
  /** Valeur métier (plus haut = plus prioritaire). */
  v: number
}

export interface BacklogSet {
  brief: string
  items: BacklogItem[]
}

const DEFAULT_VALID: readonly StoryTriple[] = [
  ['r1', 'a1', 'b1'],
  ['r2', 'a2', 'b2'],
  ['r3', 'a3', 'b3'],
]

function storySet(
  brief: string,
  roles: string[],
  actions: string[],
  benefits: string[],
  valid: readonly StoryTriple[] = DEFAULT_VALID,
): StorySet {
  const mk = (list: string[], prefix: string) => list.map((t, i) => ({ id: prefix + (i + 1), t }))
  return { brief, role: mk(roles, 'r'), action: mk(actions, 'a'), benefit: mk(benefits, 'b'), valid }
}

function backlogSet(brief: string, items: [string, number][]): BacklogSet {
  return { brief, items: items.map(([t, v], i) => ({ id: 'u' + (i + 1), t, v })) }
}

export const PO_STORY_SETS: readonly StorySet[] = [
  storySet('Boutique e-commerce TechShop.', ['un visiteur non connecté', 'un client connecté', 'un administrateur', 'un livreur externe'], ['filtrer les produits par prix', "suivre l'état de ma commande", 'retirer un produit en rupture', 'changer la couleur du logo'], ['afin de trouver vite ce que je cherche', "afin d'être rassuré sur la livraison", "afin d'éviter des commandes impossibles", "afin d'augmenter le chiffre d'affaires"]),
  storySet('Médiathèque BiblioPlus.', ['un lecteur inscrit', 'un étudiant', 'un bibliothécaire', 'un imprimeur'], ['prolonger mon emprunt en ligne', 'réserver un livre disponible', 'signaler un ouvrage abîmé', 'climatiser la salle'], ["afin d'éviter une pénalité de retard", "afin d'être sûr de l'avoir en main", 'afin de le retirer des rayons', "afin de faire des économies d'énergie"]),
  storySet('Restaurant RestoLib (commande en ligne).', ['un client affamé', 'un serveur', 'un gérant', 'un fournisseur'], ['commander un plat à emporter', 'encaisser une table', 'mettre un plat en rupture', 'refaire la devanture'], ['afin de gagner du temps le midi', "afin d'accélérer le service", 'afin de ne plus le proposer à la carte', "afin d'attirer les passants"]),
  storySet('Salle de sport FitClub.', ['un adhérent', 'un coach', 'le responsable du club', 'un commercial'], ['réserver un cours collectif', 'noter la présence des membres', 'suspendre un abonnement impayé', 'sponsoriser un marathon'], ["afin d'être sûr d'avoir une place", "afin de suivre l'assiduité", 'afin de limiter les impayés', 'afin de gagner en notoriété']),
  storySet('Plateforme scolaire EduNote.', ['un élève', 'un enseignant', 'un parent', 'un cuisinier'], ['consulter mes notes', 'saisir une évaluation', 'justifier une absence', 'commander les repas'], ['afin de suivre ma progression', 'afin de rendre les résultats rapidement', "afin d'informer l'établissement", 'afin de réduire le gaspillage']),
  storySet('Prise de rendez-vous médical MediRdv.', ['un patient', 'un médecin', 'une secrétaire médicale', 'un ambulancier'], ['prendre un rendez-vous en ligne', 'consulter mon agenda du jour', 'décaler un rendez-vous', 'laver les véhicules'], ["afin d'éviter d'attendre au téléphone", "afin d'organiser mes consultations", 'afin de prévenir le patient à temps', "afin de respecter les normes d'hygiène"]),
  storySet('Covoiturage CoVoit.', ['un passager', 'un conducteur', 'un modérateur', 'un garagiste'], ['rechercher un trajet', 'proposer un itinéraire', 'bloquer un profil signalé', 'réviser le moteur'], ['afin de voyager moins cher', 'afin de partager mes frais', 'afin de protéger la communauté', "afin d'éviter une panne"]),
  storySet('Banque en ligne BanqueNet.', ['un titulaire du compte', 'un conseiller', 'un administrateur sécurité', "un agent d'accueil"], ['faire un virement', "consulter le dossier d'un client", 'bloquer une carte volée', 'décorer le hall'], ['afin de régler une facture rapidement', 'afin de mieux conseiller', 'afin de limiter la fraude', "afin d'améliorer l'accueil"]),
  storySet("Réservation d'hôtel HotelEase.", ['un voyageur', 'un réceptionniste', 'une gouvernante', 'un jardinier'], ['réserver une chambre', 'enregistrer une arrivée', 'planifier le ménage des chambres', 'tailler les haies'], ['afin de préparer mon séjour', "afin d'accueillir vite le client", "afin d'avoir des chambres prêtes", "afin d'embellir le jardin"]),
  storySet('Billetterie TicketLive.', ['un spectateur', 'un organisateur', "un contrôleur d'accès", 'un traiteur'], ['acheter un billet en ligne', 'suivre les ventes en temps réel', "scanner les billets à l'entrée", 'préparer le buffet'], ['afin d\'assurer ma place', "afin d'ajuster la jauge", "afin d'éviter les fraudes à l'entrée", 'afin de régaler les invités']),
  storySet('Annonces immobilières ImmoView.', ['un acheteur', 'un agent immobilier', 'un propriétaire', 'un notaire'], ['filtrer les annonces par budget', 'publier un nouveau bien', 'planifier une visite', "rédiger l'acte de vente"], ['afin de cibler les biens accessibles', "afin de toucher plus d'acheteurs", 'afin de rencontrer les candidats', 'afin de sécuriser juridiquement la vente']),
  storySet('Appli déchets de la ville GreenCity.', ['un habitant', 'un agent de collecte', 'le responsable propreté', 'un fleuriste'], ['connaître les jours de collecte', 'signaler un bac non ramassé', 'planifier les tournées', 'arroser les massifs'], ['afin de sortir mes poubelles au bon moment', "afin de corriger un oubli de ramassage", "afin d'optimiser les trajets", 'afin de fleurir la ville']),
]

export const PO_BACKLOG_SETS: readonly BacklogSet[] = [
  backlogSet('Backlog TechShop (e-commerce).', [['Paiement en ligne sécurisé', 5], ['Recherche et filtres produits', 4], ['Suivi de commande', 3], ["Thème sombre de l'interface", 2], ["Page « À propos » de l'entreprise", 1]]),
  backlogSet('Backlog BiblioPlus (médiathèque).', [["Réservation d'ouvrage en ligne", 5], ['Recherche dans le catalogue', 4], ['Rappel de retard par mail', 3], ['Avis des lecteurs', 2], ["Fond d'écran saisonnier", 1]]),
  backlogSet('Backlog RestoLib (restaurant).', [['Commande en ligne', 5], ['Paiement à emporter', 4], ['Menu du jour', 3], ['Programme de fidélité', 2], ['Galerie photos des plats', 1]]),
  backlogSet('Backlog FitClub (salle de sport).', [['Réservation de cours', 5], ["Paiement de l'abonnement", 4], ['Suivi des séances', 3], ['Classement entre membres', 2], ["Playlist d'ambiance", 1]]),
  backlogSet('Backlog EduNote (scolaire).', [['Consultation des notes', 5], ['Emploi du temps', 4], ['Messagerie prof-élève', 3], ['Dépôt des devoirs', 2], ['Thème personnalisé', 1]]),
  backlogSet('Backlog MediRdv (santé).', [['Prise de rendez-vous', 5], ['Rappel SMS', 4], ['Téléconsultation', 3], ['Historique des rendez-vous', 2], ['Avis sur le praticien', 1]]),
  backlogSet('Backlog BanqueNet (banque).', [['Virement sécurisé', 5], ['Consultation du solde', 4], ['Blocage de carte', 3], ['Catégorisation des dépenses', 2], ['Widget météo', 1]]),
  backlogSet('Backlog TicketLive (billetterie).', [['Achat de billet', 5], ['Plan de salle interactif', 4], ['Billet dématérialisé', 3], ["Liste d'attente", 2], ['Partage sur les réseaux', 1]]),
  backlogSet('Backlog CoVoit (covoiturage).', [['Recherche de trajet', 5], ['Paiement en ligne', 4], ['Messagerie conducteur', 3], ['Notation des trajets', 2], ['Choix du thème', 1]]),
  backlogSet('Backlog HotelEase (hôtel).', [['Réservation de chambre', 5], ['Paiement sécurisé', 4], ['Annulation en ligne', 3], ['Avis clients', 2], ['Visite virtuelle', 1]]),
]
