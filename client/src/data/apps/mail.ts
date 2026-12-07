import type { RoleId } from '../roles'
import type { TeamId } from '../teams'

// Courriels de début de partie. `to` : rôles destinataires ('all' = toute l'équipe).
// Le dernier est un exemple d'hameçonnage (repérable : domaine techc0rp, urgence, lien).

export interface MailSeed {
  id: string
  from: string
  to: readonly RoleId[] | 'all'
  subject: string
  /** Minutes depuis minuit, le lundi (négatif = la semaine précédente). */
  at: number
  body: string
  important?: boolean
  /** Demande à traiter depuis le mail (stores/requests.ts). */
  requestKey?: string
  /** Mail pour une seule équipe (le client écrit à l'équipe qui porte le lot) ; absent = tous. */
  team?: TeamId
}

export const MAIL_SEED: readonly MailSeed[] = [
  {
    id: 'm1', from: 'manager', to: 'all', at: 8 * 60 + 2, important: true,
    subject: 'Bienvenue dans l’équipe TechShop',
    body: `Bonjour à toutes et à tous,

Vous rejoignez aujourd’hui l’équipe projet TechShop. Notre client attend une nouvelle version de sa boutique en ligne : panier, paiement et suivi de commande.

Organisation de la semaine :
- Daily stand-up chaque matin : votre Scrum Master le planifie dans l’agenda
- Sprint planning ce lundi à 10 h
- Revue de sprint et rétrospective vendredi après-midi

Le backlog est dans Jira, la documentation dans Confluence. En cas de souci matériel, passez par GLPI.

Bonne semaine,
Claire Martin
Directrice des projets`,
  },
  {
    id: 'm2', from: 'client', to: ['ba', 'po'], at: 8 * 60 + 41, important: true,
    subject: 'Appel d’offres — refonte du parcours de commande TechShop',
    body: `Bonjour,

Comme évoqué, nous lançons la refonte du parcours de commande de notre boutique.

Nos besoins (encore à préciser) :
- les clients abandonnent souvent leur panier : il faut pouvoir le retrouver plus tard ;
- le paiement doit accepter la carte bancaire et le paiement en 3 fois ;
- le client doit savoir où en est sa commande sans appeler le service client.

Nous attendons votre proposition (spécifications et planning) d’ici jeudi.

Cordialement,
Marc Lefèvre
Responsable digital — TechShop`,
  },
  {
    id: 'm3', from: 'po', to: ['dev', 'qa', 'sm'], at: 8 * 60 + 15,
    subject: 'Priorités du sprint 12',
    body: `Salut l’équipe,

Pour ce sprint, la priorité est le correctif du code promo (TS-44, src/Panier.php), qui bloque la recette et le pipeline. Les nouvelles demandes du client (frais de livraison, code postal…) arrivent chez Léa : dès que sa spec est publiée, je prépare la story et elle entre dans le sprint.

Le paiement en 3 fois (TS-47) attend le retour du client : ne le prenez pas tout de suite.

Hugo`,
  },
  {
    id: 'm4', from: 'qa', to: ['dev', 'po'], at: 7 * 60 + 58 - 24 * 60,
    subject: 'Anomalie TS-44 : total TTC faux avec une remise',
    body: `Bonjour,

En recette, quand on applique un code promo puis qu’on change la quantité d’un article, le total TTC n’est plus juste (la remise est appliquée deux fois).

Étapes pour reproduire dans le ticket Jira TS-44.

Julie`,
  },
  {
    id: 'm5', from: 'servicedesk', to: 'all', at: 7 * 60 + 30,
    subject: 'Maintenance planifiée — mardi 12 h 30',
    body: `Bonjour,

Une mise à jour du serveur de fichiers aura lieu mardi de 12 h 30 à 13 h 30. Les lecteurs réseau seront indisponibles pendant l’intervention.

Le centre de services`,
  },
  {
    id: 'm6', from: 'monitoring', to: ['admin', 'cyber', 'devops'], at: 8 * 60 + 52, important: true,
    subject: '[ALERTE] SRV-DB-01 — espace disque > 85 %',
    body: `Hôte : SRV-DB-01 (base de données production)
Déclencheur : espace disque /var/lib/mysql > 85 %
Sévérité : Moyenne
Depuis : 08:47

Cet e-mail est envoyé automatiquement par l’outil de supervision.`,
  },
  {
    id: 'm7', from: 'cyber', to: ['admin'], at: 8 * 60 + 5,
    subject: 'Comité sécurité de jeudi : points à préparer',
    body: `Salut Thomas,

Pour jeudi, il faudrait faire le point sur :
- les mises à jour en retard sur SRV-WEB-01 ;
- les tentatives de connexion SSH depuis l’extérieur ;
- la politique de mots de passe des comptes de service.

Sarah`,
  },
  {
    id: 'm8', from: 'manager', to: ['sm'], at: 8 * 60 + 20, important: true,
    subject: 'Rituels de l’équipe à planifier',
    body: `Bonjour Inès,

Le daily stand-up n’est pas encore dans l’agenda de l’équipe. Peux-tu le planifier (Outlook › Calendrier, type « Daily stand-up », répété tous les jours) et inviter les bonnes personnes ? Choisis un créneau et une salle qui conviennent à tous.

Une fois dans l’agenda, chacun y sera connecté automatiquement à l’heure dite, et c’est toi qui distribueras la parole.

Claire`,
  },
  {
    id: 'm9', from: 'phish', to: 'all', at: 8 * 60 + 58,
    subject: 'URGENT : votre mot de passe expire aujourd’hui',
    body: `Cher utilisateur,

Votre mot de passe expire dans 2 heures. Pour éviter le blocage de votre compte, confirmez vos identifiants immédiatement en cliquant sur le lien ci-dessous :

http://techc0rp-support.local/renouveler

Sans action de votre part, votre messagerie sera supprimée.

Le Service Informatique`,
  },
  {
    id: 'm10', from: 'dev', to: ['devops'], at: 8 * 60 + 34,
    subject: 'Pipeline #409 rouge sur main',
    body: `Salut Nathan,

Mon commit de vendredi soir (code promo PROMO10) a cassé le pipeline : le job « tests-recette » est rouge, donc rien n’est parti en recette.

Je regarde le bug TS-44 ce matin. Dès que mon correctif est commité, le pipeline repart tout seul : tu pourras vérifier qu’il est vert ?

Karim`,
  },
  {
    id: 'm11', from: 'po', to: ['devops', 'qa'], at: 8 * 60 + 48, important: true,
    subject: 'Mise en production du sprint 12 — jeudi',
    body: `Bonjour,

Le client attend le code promo en production jeudi. Go / no-go jeudi 14 h en salle de réunion 2, mise en production juste après si tout est vert.

Rappel : on ne met en production qu’une version validée en recette par la QA, et on garde un retour arrière prêt.

Hugo`,
  },
]
