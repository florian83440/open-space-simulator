import type { RoleId } from './roles'

// Demandes qui arrivent pendant la journée (scriptées, jamais générées) : un collègue d'une autre
// équipe, le client ou la direction écrit au joueur, qui choisit la réponse à envoyer. La qualité
// de chaque réponse (1 = la meilleure, 0,5 = partielle, 0 = à éviter) reste interne : le joueur ne
// voit que les points gagnés, jamais la bonne réponse.

export type RequestChannel = 'mail' | 'glpi'
/** Effet d'une réponse sur le ticket GLPI : résolu (défaut) ou escaladé au niveau 3 / à la sécurité. */
export type ReplyOutcome = 'resolu' | 'escalade-admin' | 'escalade-securite'

export interface WorkRequest {
  id: string
  role: RoleId
  channel: RequestChannel
  /** Expéditeur : collègue (data/colleagues), 'client' ou 'manager'. */
  from: string
  subject: string
  body: string
  /** Ce que le joueur doit décider. */
  ask: string
  /** Réponses possibles et leur qualité (interne). */
  replies: readonly (readonly [string, number, ReplyOutcome?])[]
  /** GLPI : catégorie et urgence du ticket. */
  category?: 'Matériel' | 'Réseau' | 'Serveur' | 'Application' | 'Compte / accès' | 'Sécurité'
  urgency?: 'Basse' | 'Moyenne' | 'Haute'
}

const r = (role: RoleId, channel: RequestChannel) =>
  (id: string, from: string, subject: string, body: string, ask: string, replies: [string, number, ReplyOutcome?][], extra: Partial<WorkRequest> = {}): WorkRequest =>
    ({ id: `${role}-${id}`, role, channel, from, subject, body, ask, replies, ...extra })

const ba = r('ba', 'mail')
const po = r('po', 'mail')
const sm = r('sm', 'mail')
const dev = r('dev', 'mail')
const dba = r('dba', 'mail')
const qa = r('qa', 'mail')
const devops = r('devops', 'mail')
const adminMail = r('admin', 'mail')
const adminTicket = r('admin', 'glpi')
const cyber = r('cyber', 'mail')
const support = r('support', 'glpi')

export const REQUESTS: readonly WorkRequest[] = [
  // ── BA ───────────────────────────────────────────────────────────────────────────────────
  ba('monaco', 'client', 'Codes postaux de Monaco',
    'Bonjour,\n\nNous livrons aussi Monaco (codes 980xx). Est-ce que votre contrôle du code postal les accepte ? Sinon, il faudrait les ajouter.\n\nMarc Lefèvre',
    'Que réponds-tu au client ?',
    [['Je vous propose un court échange pour préciser la règle (quels codes, quels cas), puis je mettrai la spec à jour après votre validation.', 1],
      ['C’est noté, je l’ajoute tout de suite dans la spec en cours.', 0.5],
      ['Ce n’est pas prévu, ce n’est pas possible.', 0]]),
  ba('moderne', 'client', 'Un site plus moderne',
    'Bonjour,\n\nNos clients trouvent le site un peu daté. Il faudrait qu’il soit plus moderne et plus rapide.\n\nMarc',
    'Que réponds-tu ?',
    [['Pouvez-vous préciser ce qui gêne vos clients, et ce que « rapide » veut dire pour vous (un temps d’affichage cible) ? Je pourrai alors l’écrire en règles vérifiables.', 1],
      ['Pouvez-vous m’envoyer des exemples de sites que vous aimez ?', 0.5],
      ['D’accord, nous nous en occupons.', 0]]),
  ba('seuil', 'lucas', 'Question sur votre spec livraison',
    'Salut,\n\nJe réutilise votre spec des frais de livraison pour notre appli. « Au-delà de 50 € », ça veut dire que 50 € pile est gratuit ou pas ?\n\nLucas (équipe Paiement)',
    'Que réponds-tu à Lucas ?',
    [['Je relis la règle exacte de la spec et je te réponds avec un exemple chiffré à 50 € pile ; si la spec est ambiguë, je la corrige.', 1],
      ['Je crois que oui, mais je ne suis pas sûr.', 0.5],
      ['Fais comme tu le sens.', 0]]),
  ba('mobile', 'manager', 'Appel d’offres appli mobile',
    'Bonjour,\n\nTechShop parle d’un appel d’offres pour une appli mobile. Tu peux regarder ce qu’ils veulent ?\n\nClaire',
    'Que proposes-tu à Claire ?',
    [['Je propose au client un atelier de cadrage pour recueillir le besoin avant tout chiffrage.', 1],
      ['Je laisse le PO s’en occuper.', 0.5],
      ['J’envoie tout de suite un devis au client.', 0]]),

  // ── PO ───────────────────────────────────────────────────────────────────────────────────
  po('urgent', 'client', 'Ajout urgent au sprint',
    'Bonjour,\n\nNous voudrions absolument la liste de souhaits dans la version de vendredi. C’est possible de l’ajouter ?\n\nMarc',
    'Que réponds-tu au client ?',
    [['Je l’ajoute au backlog et je l’évalue avec l’équipe : si elle vaut plus qu’une story du sprint, on peut échanger ; sinon elle sera au prochain sprint.', 1],
      ['Je l’ajoute directement au sprint en cours.', 0],
      ['Ce n’est pas possible, le sprint est fermé.', 0.5]]),
  po('us', 'lucas', 'Je ne comprends pas votre US',
    'Bonjour,\n\nOn doit s’interfacer avec votre story « Montant final de la commande », mais je ne comprends pas dans quel ordre s’appliquent la remise et les frais de port.\n\nLucas (équipe Paiement)',
    'Que réponds-tu à Lucas ?',
    [['Les critères d’acceptation et l’exemple chiffré sont dans la story et la spec Confluence ; je te propose 5 minutes pour les parcourir ensemble.', 1],
      ['Lis la story, tout y est.', 0.5],
      ['Code comme tu le sens, on verra en recette.', 0]]),
  po('pret', 'chloe', 'Besoin de votre Dev',
    'Coucou,\n\nNotre appli Mobile est en retard. Tu pourrais nous prêter votre Dev deux jours ?\n\nChloé (PO Mobile)',
    'Que réponds-tu ?',
    [['Je regarde l’impact sur notre sprint avec le Scrum Master et on en parle avec Claire pour arbitrer.', 1],
      ['Non, impossible.', 0.5],
      ['Oui, prends-le dès demain.', 0]]),
  po('date', 'client', 'Date de livraison',
    'Bonjour,\n\nPouvez-vous me donner une date ferme pour la livraison du panier complet ?\n\nMarc',
    'Que réponds-tu ?',
    [['Voici l’état de chaque lot et une prévision selon notre avancement ; je vous tiens informé à chaque mise en production.', 1],
      ['Je ne sais pas, ça dépend des développeurs.', 0],
      ['Demain sans faute.', 0]]),

  // ── SM ───────────────────────────────────────────────────────────────────────────────────
  sm('salle', 'bastien', 'Salle 1 le matin',
    'Salut,\n\nOn voudrait la salle 1 tous les matins à 9 h 30 pour notre daily. Ça vous gêne ?\n\nBastien (SM Paiement)',
    'Que réponds-tu ?',
    [['Je regarde l’agenda des deux équipes et je te propose des créneaux qui ne se chevauchent pas.', 1],
      ['Prenez la visio, c’est plus simple.', 0.5],
      ['Non, la salle est à nous.', 0]]),
  sm('deborde', 'amandine', 'Vos réunions débordent',
    'Bonjour,\n\nVos réunions finissent souvent en retard et mon équipe attend devant la salle.\n\nAmandine',
    'Que réponds-tu ?',
    [['Désolé : je vais timeboxer nos réunions et libérer la salle à l’heure.', 1],
      ['Réservez une autre salle.', 0.5],
      ['Ce n’est pas mon problème.', 0]]),
  sm('interruptions', 'manager', 'Interruptions',
    'Bonjour,\n\nLe DevOps me dit qu’il est interrompu toute la journée par d’autres équipes. Tu as une idée ?\n\nClaire',
    'Que proposes-tu ?',
    [['Faire passer les demandes externes par un ticket ou le backlog, avec un créneau fixe pour y répondre.', 1],
      ['Lui dire de refuser toutes les demandes.', 0.5],
      ['Lui conseiller de mettre un casque.', 0]]),
  sm('api', 'lucas', 'Votre API change sans prévenir',
    'Salut,\n\nVotre API panier a changé hier et nos tests sont cassés. Personne ne nous a prévenus.\n\nLucas',
    'Que réponds-tu ?',
    [['Je propose un point entre nos deux équipes et une annonce systématique des changements d’API.', 1],
      ['Je transmets au Dev, qu’il se débrouille.', 0.5],
      ['Adaptez vos tests.', 0]]),

  // ── Dev ──────────────────────────────────────────────────────────────────────────────────
  dev('fraisport', 'lucas', 'Utiliser fraisDePort()',
    'Salut,\n\nJe voudrais appeler votre fonction fraisDePort() mais je ne sais pas ce qu’elle renvoie pour un panier vide.\n\nLucas',
    'Que réponds-tu ?',
    [['Voici sa signature ; la règle est dans la spec Confluence, et je peux te montrer le cas avec php -r.', 1],
      ['Lis le code, c’est dans src/.', 0.5],
      ['Ne l’utilise pas, refais ton propre calcul.', 0]]),
  dev('plante', 'amandine', 'Ça plante',
    'Bonjour,\n\nVotre API panier plante quand je teste depuis l’appli Mobile.\n\nAmandine (QA Mobile)',
    'Que réponds-tu ?',
    [['Peux-tu me donner l’entrée exacte, le résultat attendu et le résultat obtenu ? Je crée l’anomalie dans Jira.', 1],
      ['Je corrige tout de suite.', 0.5],
      ['Chez moi, ça marche.', 0]]),
  dev('commit', 'elodie', 'Messages de commit',
    'Hello,\n\nDans l’historique, plusieurs commits s’appellent juste « modif ». Difficile de savoir quoi revenir en arrière en cas de souci.\n\nÉlodie (plateforme)',
    'Que réponds-tu ?',
    [['Tu as raison : j’écris désormais des messages clairs, par exemple « fix(panier): remise appliquée une seule fois ».', 1],
      ['Je ferai attention.', 0.5],
      ['Ce n’est pas important, le code compte plus.', 0]]),
  dev('sql', 'yasmine', 'Saisie utilisateur dans une requête',
    'Bonjour,\n\nLors d’une revue, j’ai vu qu’une saisie utilisateur part telle quelle dans une requête SQL.\n\nYasmine (sécurité)',
    'Que réponds-tu ?',
    [['Je passe par une requête préparée et je te demande une relecture.', 1],
      ['J’ajoute un commentaire pour le signaler.', 0],
      ['C’est une appli interne, ce n’est pas grave.', 0]]),

  // ── DBA ──────────────────────────────────────────────────────────────────────────────────
  dba('export', 'mehdi', 'Export des clients pour le marketing',
    'Salut,\n\nLe marketing me demande un export de tous les clients (nom, e-mail, adresse) pour une campagne. Tu peux me l’envoyer en CSV ?\n\nMehdi',
    'Que réponds-tu à Mehdi ?',
    [['Je demande quelle campagne, sur quelle base légale (consentement des clients) et quelles colonnes sont vraiment nécessaires ; je n’exporte que celles-là, par un canal sécurisé.', 1],
      ['Je l’envoie, mais seulement les e-mails.', 0.5],
      ['Je t’envoie la table client complète en pièce jointe.', 0]]),
  dba('prod', 'lucas', 'Accès à la base de production',
    'Bonjour,\n\nPour déboguer plus vite côté Paiement, tu peux me donner le mot de passe administrateur de la base de production ?\n\nLucas (équipe Paiement)',
    'Que réponds-tu à Lucas ?',
    [['Je ne partage pas le compte administrateur : je lui propose un compte en lecture seule sur une copie anonymisée, ou je lance moi-même la requête dont il a besoin.', 1],
      ['Je lui donne un compte personnel en lecture seule sur la production.', 0.5],
      ['Je lui donne le mot de passe, c’est un collègue.', 0]]),
  dba('lente', 'chloe', 'La page « Mes commandes » est lente',
    'Coucou,\n\nDepuis qu’il y a plus de commandes, la page « Mes commandes » met 6 secondes à s’afficher. La requête filtre sur commande.client_id. Une idée ?\n\nChloé',
    'Que proposes-tu à Chloé ?',
    [['Je regarde le plan d’exécution de la requête (EXPLAIN) ; s’il parcourt toute la table, j’ajoute un index sur commande.client_id et je mesure avant/après.', 1],
      ['J’ajoute des index sur toutes les colonnes de la table commande.', 0.5],
      ['On demande un serveur plus puissant.', 0]]),
  dba('suppr', 'yasmine', 'Supprimer les vieilles commandes',
    'Bonjour,\n\nLa base grossit. Je pense lancer ce soir, directement en production : DELETE FROM commande WHERE date < 2024. Ça te va ?\n\nYasmine',
    'Que réponds-tu à Yasmine ?',
    [['Pas en direct : on vérifie d’abord les obligations de conservation (factures), on fait une sauvegarde, on teste sur une copie (lignes liées comprises) puis on planifie l’opération.', 1],
      ['D’accord, mais fais une sauvegarde avant.', 0.5],
      ['Oui, vas-y, ça libérera de la place.', 0]]),

  // ── QA ───────────────────────────────────────────────────────────────────────────────────
  qa('limites', 'amandine', 'Vos cas limites',
    'Bonjour,\n\nComment vous choisissez vos cas de test pour un seuil, par exemple « gratuit au-delà de 50 € » ?\n\nAmandine (QA Mobile)',
    'Que réponds-tu ?',
    [['Je teste pile sur le seuil, juste avant et juste après, plus des valeurs vides ou négatives.', 1],
      ['Je teste quelques montants au hasard.', 0.5],
      ['Je teste seulement 100 €.', 0]]),
  qa('conteste', 'lucas', 'Ta recette est fausse',
    'Salut,\n\nTa recette sur les frais de livraison échoue, mais je suis sûr que ma fonction est bonne.\n\nLucas',
    'Que réponds-tu ?',
    [['On relit la règle de la spec ensemble : si mon attendu vient bien de la spec, l’anomalie reste ouverte.', 1],
      ['Je change l’attendu pour que ça passe.', 0],
      ['Je supprime le cas.', 0]]),
  qa('presse', 'client', 'Valider sans tester ?',
    'Bonjour,\n\nNous sommes pressés : pouvez-vous valider la version aujourd’hui sans faire tous les tests ?\n\nMarc',
    'Que réponds-tu ?',
    [['Je ne valide qu’après recette, mais je commence par les cas les plus critiques pour aller vite.', 1],
      ['Je valide, on testera après.', 0],
      ['Non, ce sera la semaine prochaine.', 0.5]]),
  qa('aide', 'chloe', 'Tester notre appli',
    'Coucou,\n\nTu pourrais tester notre appli Mobile cet après-midi ?\n\nChloé (PO Mobile)',
    'Que réponds-tu ?',
    [['Je vois avec mon PO et mon SM si c’est compatible avec notre sprint, et je te réponds.', 1],
      ['Oui, j’arrête tout et j’y vais.', 0],
      ['Non.', 0.5]]),

  // ── DevOps ───────────────────────────────────────────────────────────────────────────────
  devops('vendredi', 'lucas', 'Mise en prod vendredi 17 h 45',
    'Salut,\n\nTu peux mettre notre version en production vendredi à 17 h 45 ? La recette n’est pas finie mais ça devrait aller.\n\nLucas',
    'Que réponds-tu ?',
    [['Pas sans recette validée ; ensuite je propose un créneau en journée, avec un retour arrière prêt.', 1],
      ['D’accord, mais tu restes au cas où.', 0],
      ['Jamais le vendredi.', 0.5]]),
  devops('disque', 'mehdi', 'Disque du serveur de recette',
    'Bonjour,\n\nLe disque du serveur de recette est plein : ce sont les anciens artefacts de build.\n\nMehdi (infrastructure)',
    'Que réponds-tu ?',
    [['J’ajoute au pipeline une purge automatique des anciens artefacts, en gardant les dernières versions.', 1],
      ['Ajoute un disque plus grand.', 0.5],
      ['Supprime tout le dossier.', 0]]),
  devops('secret', 'yasmine', 'Mot de passe en clair dans la CI',
    'Bonjour,\n\nLe mot de passe de la base apparaît en clair dans la configuration du pipeline.\n\nYasmine',
    'Que réponds-tu ?',
    [['Je le passe en variable secrète masquée et je fais changer le mot de passe exposé.', 1],
      ['Je le déplace dans un autre fichier.', 0],
      ['Seule l’équipe y a accès, ce n’est pas grave.', 0]]),
  devops('rollback', 'elodie', 'Vos retours arrière',
    'Hello,\n\nComment tu t’assures de pouvoir revenir en arrière si une mise en production casse ?\n\nÉlodie',
    'Que réponds-tu ?',
    [['Je garde la version précédente déployable et je teste le retour arrière en recette.', 1],
      ['Je corrige directement en production.', 0],
      ['Je garde une sauvegarde quelque part.', 0.5]]),

  // ── Admin ────────────────────────────────────────────────────────────────────────────────
  adminTicket('disque', 'monitoring', 'SRV-DB-01 : /var à 92 %',
    'Alerte de supervision : le volume /var de SRV-DB-01 est à 92 % et augmente de 2 % par heure.',
    'Comment traites-tu cet incident ?',
    [['Je cherche ce qui grossit, je purge ou j’étends le volume dans une fenêtre prévenue, puis je surveille.', 1],
      ['J’ajoute un disque sans chercher la cause.', 0.5],
      ['Je supprime des fichiers au hasard dans /var.', 0]],
    { category: 'Serveur', urgency: 'Haute' }),
  adminMail('arrivee', 'bastien', 'Arrivée lundi',
    'Bonjour,\n\nUn nouveau développeur arrive lundi dans mon équipe. Tu peux préparer ce qu’il faut ?\n\nBastien',
    'Que réponds-tu ?',
    [['Je crée son compte avec les groupes de son équipe, je prépare son poste et je lui transmets ses accès de façon sécurisée.', 1],
      ['Je lui donnerai le compte d’un ancien collègue.', 0],
      ['Qu’il passe me voir lundi.', 0.5]]),
  adminTicket('fichiers', 'support', 'Escalade : serveur de fichiers injoignable',
    'Escalade du support : plusieurs utilisateurs n’accèdent plus au partage \\\\SRV-FILES. Postes et réseau local vérifiés, OK.',
    'Comment traites-tu ce ticket ?',
    [['Je vérifie la supervision, je diagnostique le serveur et je tiens le support informé dans le ticket.', 1],
      ['Je redémarre le serveur tout de suite, sans regarder.', 0.5],
      ['Je renvoie le ticket au support.', 0]],
    { category: 'Serveur', urgency: 'Haute' }),
  adminMail('sauvegardes', 'yasmine', 'Sauvegardes jamais testées',
    'Bonjour,\n\nLes sauvegardes des serveurs n’ont jamais été restaurées pour vérifier qu’elles marchent.\n\nYasmine',
    'Que réponds-tu ?',
    [['Je planifie un test de restauration et je le documente.', 1],
      ['Les sauvegardes tournent tous les soirs, ça suffit.', 0],
      ['Je doublerai les sauvegardes.', 0.5]]),

  // ── Cyber ────────────────────────────────────────────────────────────────────────────────
  cyber('phishing', 'chloe', 'Mail bizarre',
    'Bonjour,\n\nJ’ai reçu un mail de « it-support@techc0rp-support.local » qui me demande mon mot de passe avant ce soir. Je fais quoi ?\n\nChloé',
    'Que réponds-tu ?',
    [['Ne clique pas et ne réponds pas : transfère-le-moi, je bloque l’expéditeur et je préviens tout le monde.', 1],
      ['Supprime-le simplement.', 0.5],
      ['Réponds pour vérifier si c’est vrai.', 0]]),
  cyber('nuit', 'mehdi', 'Connexions la nuit',
    'Bonjour,\n\nUn poste du 3ᵉ se connecte toutes les nuits à une adresse IP inconnue à l’étranger.\n\nMehdi',
    'Que réponds-tu ?',
    [['On isole le poste du réseau, j’analyse et j’ouvre un incident de sécurité.', 1],
      ['On surveille encore quelques jours.', 0.5],
      ['On éteint le poste et on n’en parle plus.', 0]]),
  cyber('secret', 'lucas', 'Mot de passe dans le code',
    'Salut,\n\nJe peux mettre le mot de passe de la base directement dans le code ? C’est plus simple.\n\nLucas',
    'Que réponds-tu ?',
    [['Non : il va dans un coffre à secrets ou une variable d’environnement, jamais dans le dépôt.', 1],
      ['Seulement si le dépôt est privé.', 0],
      ['Oui, mais chiffre-le en base64.', 0]]),
  cyber('usb', 'manager', 'Clé USB trouvée',
    'Bonjour,\n\nQuelqu’un a trouvé une clé USB sur le parking. Je la branche pour retrouver son propriétaire ?\n\nClaire',
    'Que réponds-tu ?',
    [['Surtout pas : donne-la-moi, je l’analyserai sur un poste isolé.', 1],
      ['Branche-la sur un vieux poste.', 0.5],
      ['Oui, regarde ce qu’il y a dessus.', 0]]),

  // ── Technicien support (tickets GLPI) ────────────────────────────────────────────────────
  support('impression-confidentielle', 'romain', 'Imprimer un document confidentiel',
    'Je dois imprimer les contrats de deux clients sur l’imprimante partagée IMP-01. Comment éviter que quelqu’un les récupère avant moi ?',
    'Comment traites-tu ce ticket ?',
    [['Je lui active l’impression sécurisée : le document ne sort qu’une fois son code saisi sur l’imprimante.', 1],
      ['Je lui conseille d’imprimer puis de courir au coin impression.', 0.5],
      ['Je clôture : l’imprimante est partagée, on n’y peut rien.', 0]],
    { category: 'Application', urgency: 'Basse' }),
  support('mdp', 'chloe', 'Mot de passe oublié',
    'J’ai oublié mon mot de passe Windows après mes congés.',
    'Comment traites-tu ce ticket ?',
    [['Je vérifie son identité, je réinitialise avec changement obligatoire à la connexion.', 1],
      ['J’escalade à l’Admin.', 0.5, 'escalade-admin'],
      ['Je lui envoie un nouveau mot de passe par mail.', 0]],
    { category: 'Compte / accès', urgency: 'Moyenne' }),
  support('outlook', 'amandine', 'Outlook se ferme tout seul',
    'Outlook se ferme dès que je l’ouvre, depuis ce matin.',
    'Comment traites-tu ce ticket ?',
    [['Je teste en mode sans échec, je désactive les compléments, je répare le profil ; si ça persiste, j’escalade avec ce que j’ai essayé.', 1],
      ['J’escalade tout de suite.', 0.5, 'escalade-admin'],
      ['Je réinstalle Windows.', 0]],
    { category: 'Application', urgency: 'Moyenne' }),
  support('reseau', 'bastien', 'Plus de réseau au 3ᵉ',
    'Plusieurs personnes du 3ᵉ étage n’ont plus de réseau depuis 10 minutes.',
    'Comment traites-tu ce ticket ?',
    [['Plusieurs postes touchés : je regarde la supervision et j’escalade à l’Admin avec la liste des postes et l’heure.', 1, 'escalade-admin'],
      ['Je redémarre chaque poste un par un.', 0.5],
      ['J’attends de voir si ça revient.', 0]],
    { category: 'Réseau', urgency: 'Haute' }),
  support('logiciel', 'lucas', 'Droits administrateur pour installer un outil',
    'Je voudrais les droits administrateur sur mon poste pour installer un outil de capture d’écran.',
    'Comment traites-tu la demande ?',
    [['Pas de droits administrateur : j’installe l’outil s’il est au catalogue validé, sinon je transmets la demande à l’Admin pour validation.', 1],
      ['Je refuse et je clôture.', 0.5],
      ['Je lui donne les droits administrateur locaux.', 0]],
    { category: 'Application', urgency: 'Basse' }),
  support('fauxsite', 'yasmine', 'Identifiants saisis sur un faux site',
    'Un utilisateur de la compta a saisi ses identifiants sur un faux site ce matin.',
    'Comment traites-tu ce ticket ?',
    [['Je réinitialise son mot de passe tout de suite, je vérifie ses connexions récentes et je préviens la Cyber.', 1, 'escalade-securite'],
      ['Je lui dis de faire attention la prochaine fois.', 0],
      ['Je change son mot de passe et je clôture.', 0.5]],
    { category: 'Sécurité', urgency: 'Haute' }),
]

export function requestsFor(role: RoleId): WorkRequest[] {
  return REQUESTS.filter((x) => x.role === role)
}

export function findRequest(id: string): WorkRequest | undefined {
  return REQUESTS.find((x) => x.id === id)
}
